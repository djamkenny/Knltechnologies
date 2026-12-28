import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const orderSchema = z.object({
  service_id: z.string().uuid(),
  handle: z.string().min(1).max(40),
  buyer_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(60).optional().or(z.literal("")),
  company: z.string().trim().max(160).optional().or(z.literal("")),
  quantity: z.coerce.number().int().min(1).max(999).default(1),
  budget: z.coerce.number().min(0).max(100_000_000).optional(),
  message: z.string().trim().max(1500).optional().or(z.literal("")),
});

export type PurchaseRequestInput = z.input<typeof orderSchema>;

export interface PurchaseRequestResult {
  ok: boolean;
  request_id?: string;
  forwarded?: boolean;
  error?: string;
}

/**
 * Public purchase / booking request from a storefront listing. Stored as a
 * lead and forwarded to the automation engine with a commerce `order` block.
 */
export const submitPurchaseRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => orderSchema.parse(input))
  .handler(async ({ data }): Promise<PurchaseRequestResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const {
      buildLeadDispatchPayload,
      toEnginePayload,
      callEngine,
      maskSensitive,
    } = await import("./engine.server");

    const { data: store } = await supabaseAdmin
      .from("storefronts")
      .select("id, handle, display_name, user_id, published, whatsapp_number, notify_rule, google_script_url")
      .eq("handle", data.handle.toLowerCase())
      .eq("published", true)
      .maybeSingle();
    if (!store) return { ok: false, error: "This storefront is not available." };

    const { data: item } = await supabaseAdmin
      .from("store_services")
      .select(
        "id, title, kind, price, currency, category, condition, delivery_time, stock, images, image_url, description, tags",
      )
      .eq("id", data.service_id)
      .eq("store_id", store.id)
      .eq("active", true)
      .maybeSingle();
    if (!item) return { ok: false, error: "This listing is no longer available." };

    const { data: ownerProfile } = await supabaseAdmin
      .from("profiles")
      .select("email, full_name")
      .eq("id", store.user_id)
      .maybeSingle();

    const notifyRule = (store as { notify_rule?: string | null }).notify_rule ?? "whatsapp";
    const sellerWhatsapp = (store as { whatsapp_number?: string | null }).whatsapp_number ?? null;
    // Per-store order webhook, read straight from the store record. Null when
    // the seller has not set one — no fallback/default URL is ever used.
    const storeWebhookUrl =
      (store as { google_script_url?: string | null }).google_script_url ?? null;
    const notify = {
      rule: notifyRule,
      whatsapp: sellerWhatsapp,
      whatsapp_link: sellerWhatsapp
        ? `https://wa.me/${sellerWhatsapp.replace(/[^\d]/g, "")}`
        : null,
      email: ownerProfile?.email ?? null,
      seller_name: ownerProfile?.full_name ?? store.display_name,
      channels: notifyRule === "both" ? ["whatsapp", "email"] : [notifyRule],
    };

    const isProduct = item.kind === "product";
    const total = Number(item.price ?? 0) * data.quantity;
    const summary = `${data.quantity} × ${item.title} (${item.kind}) from @${store.handle}`;

    // Human-readable description of what the listing is, so the automation
    // engine can understand the purpose of the payload without extra lookups.
    const listingDescription =
      (item.description ?? "").trim() ||
      `${item.title} — ${isProduct ? "product" : "service"}${
        item.category ? ` in ${item.category}` : ""
      } offered by ${store.display_name} (@${store.handle}).`;

    const requestPurpose = isProduct
      ? `Customer wants to buy ${data.quantity} unit(s) of the product "${item.title}" from @${store.handle}.`
      : `Customer wants to book the service "${item.title}" (${data.quantity} unit(s)/session(s)) from @${store.handle}.`;

    const requestDescription = [
      requestPurpose,
      `Listing description: ${listingDescription}`,
      data.message ? `Customer note: ${data.message}` : null,
    ]
      .filter(Boolean)
      .join(" ");

    const { data: row, error } = await supabaseAdmin
      .from("leads")
      .insert({
        company: data.company || null,
        contact_name: data.buyer_name,
        email: data.email,
        phone: data.phone || null,
        channel: "Marketplace",
        source: `market:${store.handle}`,
        status: "captured",
        owner_user_id: store.user_id,
        store_id: store.id,
        listing_id: item.id,
        routed_to: `store:${store.handle}`,
        payload: {
          owner_user_id: store.user_id,
          store_id: store.id,
          request_type: "purchase_request",
          message: data.message || "",
          store_handle: store.handle,
          store_name: store.display_name,
          listing_id: item.id,
          listing_title: item.title,
          listing_kind: item.kind,
          listing_category: item.category ?? null,
          listing_description: listingDescription,
          request_purpose: requestPurpose,
          description: requestDescription,
          quantity: data.quantity,
          unit_price: Number(item.price ?? 0),
          total,
          currency: item.currency,
          budget: data.budget ?? total,
          seller_whatsapp: notify.whatsapp,
          seller_email: notify.email,
          notify_rule: notify.rule,
          notify: notify as unknown as Record<string, unknown>,
        } as never,
      })
      .select("id")
      .single();

    if (error || !row) return { ok: false, error: "Could not record your request." };

    await supabaseAdmin.from("engine_events").insert({
      lead_id: row.id,
      stage: "captured",
      message: `Purchase request: ${summary}`,
    });

    const dispatch = await buildLeadDispatchPayload({
      lead_id: row.id,
      company: data.company || null,
      contact_name: data.buyer_name,
      email: data.email,
      phone: data.phone || null,
      channel: "Marketplace",
      source: `market:${store.handle}`,
      // Deliver to THIS seller's own destination only.
      ownerUserId: store.user_id,
      destinationOverride: {
        provider: "google_sheets",
        label: `${store.display_name} (@${store.handle})`,
        webhook_url: storeWebhookUrl,
        owner_user_id: store.user_id,
      },
      payload: {
        message: data.message || summary,
        budget: data.budget ?? total,
        description: requestDescription,
        listing_description: listingDescription,
        request_purpose: requestPurpose,
      },
    });

    const outbound = {
      ...toEnginePayload(dispatch.body as unknown as Record<string, unknown>),
      event: "order.requested",
      request_type: "purchase_request",
      summary,
      description: requestDescription,
      purpose: requestPurpose,
      notify,
      store_webhook_url: storeWebhookUrl,
      destination: {
        type: "storefront_owner",
        notify,
        owner_user_id: store.user_id,
        store_id: store.id,
        store_handle: store.handle,
        store_webhook_url: storeWebhookUrl,
        listing_id: item.id,
        dashboard: "/store",
      },
      order: {
        request_id: row.id,
        description: requestDescription,
        purpose: requestPurpose,
        store: {
          id: store.id,
          handle: store.handle,
          display_name: store.display_name,
          owner_id: store.user_id,
          whatsapp: notify.whatsapp,
          email: notify.email,
          notify_rule: notify.rule,
          webhook_url: storeWebhookUrl,
        },
        notify,
        item: {
          id: item.id,
          title: item.title,
          kind: item.kind,
          description: listingDescription,
          tags: item.tags ?? [],
          category: item.category,
          condition: item.condition,
          unit_price: Number(item.price ?? 0),
          currency: item.currency,
          delivery_time: item.delivery_time,
          stock: item.stock,
          image: item.images?.[0] ?? item.image_url ?? null,
        },
        quantity: data.quantity,
        total,
        currency: item.currency,
        buyer: {
          name: data.buyer_name,
          email: data.email,
          phone: data.phone || null,
          company: data.company || null,
        },
        note: data.message || null,
        requested_at: new Date().toISOString(),
      },
    };

    const forwarded = await callEngine("ENGINE_INTAKE_URL", outbound);

    await supabaseAdmin.from("engine_events").insert({
      lead_id: row.id,
      stage: "dispatch",
      level: forwarded.ok ? "info" : "error",
      message: forwarded.ok
        ? `Purchase request sent to the automation engine (${summary})`
        : forwarded.configured
          ? `Engine dispatch failed (${forwarded.status ?? 0}): ${forwarded.detail ?? "unknown error"}`
          : "Automation engine endpoint is not configured",
      detail: maskSensitive(outbound) as never,
    });

    // Email notifications: seller alert + buyer acknowledgement.
    const requestKind = isProduct ? "order" : "booking";
    const totalLabel = `${item.currency ?? ""} ${total.toLocaleString()}`.trim();
    const emailNotes: string[] = [];

    try {
      const { sendTemplateEmail } = await import("./email-templates/send-email");

      if (notify.email && notify.rule !== "whatsapp") {
        const sellerSend = await sendTemplateEmail("seller-new-request", notify.email, {
          templateData: {
            sellerName: notify.seller_name,
            storeName: store.display_name,
            requestKind,
            itemTitle: item.title,
            quantity: data.quantity,
            total: totalLabel,
            buyerName: data.buyer_name,
            buyerEmail: data.email,
            buyerPhone: data.phone || null,
            note: data.message || null,
            whatsappLink: notify.whatsapp_link,
          },
          replyTo: data.email,
          idempotencyKey: `seller-new-request-${row.id}`,
        });
        emailNotes.push(
          sellerSend.sent ? `Seller notified at ${notify.email}` : "Seller email suppressed",
        );
      }

      const buyerSend = await sendTemplateEmail("buyer-request-received", data.email, {
        templateData: {
          buyerName: data.buyer_name,
          storeName: store.display_name,
          requestKind,
          itemTitle: item.title,
          quantity: data.quantity,
          total: totalLabel,
        },
        idempotencyKey: `buyer-request-received-${row.id}`,
      });
      emailNotes.push(
        buyerSend.sent ? `Confirmation sent to ${data.email}` : "Buyer email suppressed",
      );

      if (emailNotes.length) {
        await supabaseAdmin.from("engine_events").insert({
          lead_id: row.id,
          stage: "notify",
          level: "info",
          message: emailNotes.join(" · "),
        });
      }
    } catch (emailError) {
      await supabaseAdmin.from("engine_events").insert({
        lead_id: row.id,
        stage: "notify",
        level: "error",
        message: `Email notification failed: ${
          emailError instanceof Error ? emailError.message : "unknown error"
        }`,
      });
    }

    return { ok: true, request_id: row.id, forwarded: forwarded.ok };
  });


export interface StoreRequest {
  id: string;
  created_at: string;
  status: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  listing_id: string | null;
  payload: Record<string, string | number | boolean | null>;
}

/** Requests placed on the signed-in seller's own listings. */
export const listMyStoreRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StoreRequest[]> => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "store");
    const { data, error } = await context.supabase
      .from("leads")
      .select("id, created_at, status, contact_name, email, phone, company, listing_id, payload")
      .eq("owner_user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) return [];
    return (data ?? []).map((row) => ({
      ...row,
      payload: (row.payload as Record<string, string | number | boolean | null> | null) ?? {},
    }));
  });
