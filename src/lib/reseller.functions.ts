import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

/* ------------------------------------------------------------------ types */

export interface ComboItem {
  id: string;
  combo_id: string;
  product_id: string | null;
  name: string;
  image_url: string | null;
  qty: number;
  suggested_unit_price: number;
}

export interface Combo {
  id: string;
  name: string;
  description: string;
  image_url: string | null;
  kind: string;
  wholesale_price: number;
  suggested_unit_price: number;
  currency: string;
  stock: number;
  sort: number;
  active: boolean;
  items: ComboItem[];
}

export interface SellerApplication {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  business_name: string;
  phone: string;
  region: string;
  city: string | null;
  category: string;
  wants_store?: boolean;
  store_plan?: string;
  industry?: string;
  about: string;
  document_url: string | null;
  status: string;
  decline_reason: string | null;
  store_id: string | null;
  created_at: string;
}

export interface StockItem {
  id: string;
  name: string;
  description: string;
  image_url: string | null;
  suggested_price: number;
  currency: string;
  qty_total: number;
  qty_listed: number;
  qty_sold: number;
  listing_id: string | null;
  combo_id: string | null;
}

export interface ComboOrder {
  id: string;
  combo_id: string;
  buyer_email: string;
  buyer_name: string;
  qty: number;
  amount: number;
  currency: string;
  status: string;
  released: boolean;
  payment_ref: string | null;
  created_at: string;
}

const COMBO_COLUMNS =
  "id, name, description, image_url, kind, wholesale_price, suggested_unit_price, currency, stock, sort, active";
const ITEM_COLUMNS = "id, combo_id, product_id, name, image_url, qty, suggested_unit_price";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function handleFrom(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28) || "store"
  );
}

/* ------------------------------------------------------- registration */

const registrationSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  business_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().min(6).max(30),
  region: z.string().trim().min(2).max(80),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  category: z.string().trim().max(120).optional().or(z.literal("")),
  about: z.string().trim().max(1200).optional().or(z.literal("")),
  document_url: z.string().trim().max(600).optional().or(z.literal("")),
  wants_store: z.boolean().default(false),
  store_plan: z.enum(["", "ignite", "engine", "enterprise"]).default(""),
  industry: z.string().trim().max(80).default(""),
});

export type SellerRegistrationInput = z.input<typeof registrationSchema>;

/**
 * Public seller registration. No login is created here — the application is
 * simply recorded. The account (and a temporary password) is only issued when
 * an admin approves it, so nobody reaches the workspace before review.
 */
export const registerSeller = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => registrationSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.toLowerCase();

    const { data: existing } = await supabaseAdmin
      .from("seller_applications")
      .select("id, status")
      .eq("email", email)
      .maybeSingle();
    if (existing) {
      const status = (existing as { status: string }).status;
      if (status === "approved")
        return { ok: false, error: "This email already has an approved seller account. Sign in instead." };
      if (status === "pending")
        return { ok: false, error: "We already have an application for this email. We will email you once it is reviewed." };
    }

    const { error } = await supabaseAdmin.from("seller_applications").insert({
      user_id: null,
      email,
      full_name: data.full_name,
      business_name: data.business_name,
      phone: data.phone,
      region: data.region,
      city: data.city || null,
      category: data.category || "",
      about: data.about || "",
      document_url: data.document_url || null,
      wants_store: data.wants_store,
      store_plan: data.wants_store ? data.store_plan : "",
      industry: data.industry,
    } as never);
    if (error) return { ok: false, error: "Could not save your application. Try again." };

    return { ok: true };
  });

/** What the signed-in person is allowed to do: application state + store. */
export const getMySellerStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{ application: SellerApplication | null; hasStore: boolean; admin: boolean }> => {
      const { supabase, userId } = context;
      const [{ data: application }, { data: store }, { data: roles }] = await Promise.all([
        supabase
          .from("seller_applications")
          .select("*")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase.from("storefronts").select("id").eq("user_id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId),
      ]);
      return {
        application: (application ?? null) as SellerApplication | null,
        hasStore: Boolean(store),
        admin: ((roles ?? []) as { role: string }[]).some((r) => r.role === "admin"),
      };
    },
  );

/* ------------------------------------------------------------- combos */

/** Public wholesale shelf. */
export const listCombos = createServerFn({ method: "GET" }).handler(async (): Promise<Combo[]> => {
  const client = publicClient();
  const { data: combos } = await client
    .from("combos")
    .select(COMBO_COLUMNS)
    .eq("active", true)
    .order("sort", { ascending: true })
    .order("name", { ascending: true });
  const rows = (combos ?? []) as Omit<Combo, "items">[];
  if (!rows.length) return [];
  const { data: items } = await client
    .from("combo_items")
    .select(ITEM_COLUMNS)
    .in(
      "combo_id",
      rows.map((r) => r.id),
    );
  const byCombo = new Map<string, ComboItem[]>();
  for (const item of (items ?? []) as ComboItem[]) {
    const list = byCombo.get(item.combo_id) ?? [];
    list.push(item);
    byCombo.set(item.combo_id, list);
  }
  return rows.map((row) => ({ ...row, items: byCombo.get(row.id) ?? [] }));
});

async function assertAdmin(supabase: {
  rpc: (name: "has_role", args: { _user_id: string; _role: "admin" }) => Promise<{ data: unknown }>;
}, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return Boolean(data);
}

/** Admin combo desk: combos, shop products to build from, and combo orders. */
export const getComboDesk = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{
      admin: boolean;
      combos: Combo[];
      orders: ComboOrder[];
      products: { id: string; name: string; image_url: string | null; price: number }[];
    }> => {
      const { supabase, userId } = context;
      if (!(await assertAdmin(supabase as never, userId)))
        return { admin: false, combos: [], orders: [], products: [] };

      const [{ data: combos }, { data: items }, { data: orders }, { data: products }] =
        await Promise.all([
          supabase.from("combos").select(COMBO_COLUMNS).order("sort", { ascending: true }),
          supabase.from("combo_items").select(ITEM_COLUMNS),
          supabase
            .from("combo_orders")
            .select("id, combo_id, buyer_email, buyer_name, qty, amount, currency, status, released, payment_ref, created_at")
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("supermarket_products")
            .select("id, name, image_url, price")
            .order("name", { ascending: true }),
        ]);

      const byCombo = new Map<string, ComboItem[]>();
      for (const item of (items ?? []) as ComboItem[]) {
        const list = byCombo.get(item.combo_id) ?? [];
        list.push(item);
        byCombo.set(item.combo_id, list);
      }

      return {
        admin: true,
        combos: ((combos ?? []) as Omit<Combo, "items">[]).map((row) => ({
          ...row,
          items: byCombo.get(row.id) ?? [],
        })),
        orders: (orders ?? []) as ComboOrder[],
        products: (products ?? []) as {
          id: string;
          name: string;
          image_url: string | null;
          price: number;
        }[],
      };
    },
  );

const comboSchema = z.object({
  id: z.string().uuid().nullable().default(null),
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1200).optional().or(z.literal("")),
  image_url: z.string().trim().max(600).optional().or(z.literal("")),
  kind: z.enum(["bundle", "pack"]).default("bundle"),
  wholesale_price: z.coerce.number().min(0).max(10_000_000),
  suggested_unit_price: z.coerce.number().min(0).max(10_000_000),
  currency: z.enum(["GHS", "USD"]).default("GHS"),
  stock: z.coerce.number().int().min(0).max(100_000).default(0),
  sort: z.coerce.number().int().min(0).max(9999).default(0),
  active: z.boolean().default(true),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid().nullable().default(null),
        name: z.string().trim().min(1).max(140),
        image_url: z.string().trim().max(600).optional().or(z.literal("")),
        qty: z.coerce.number().int().min(1).max(1000).default(1),
        suggested_unit_price: z.coerce.number().min(0).max(10_000_000).default(0),
      }),
    )
    .min(1)
    .max(40),
});

export type ComboInput = z.input<typeof comboSchema>;

/** Create or update one combo with its contents. */
export const saveCombo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => comboSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { supabase, userId } = context;
    if (!(await assertAdmin(supabase as never, userId)))
      return { ok: false, error: "Admins only." };

    const row = {
      name: data.name,
      description: data.description || "",
      image_url: data.image_url || null,
      kind: data.kind,
      wholesale_price: data.wholesale_price,
      suggested_unit_price: data.suggested_unit_price,
      currency: data.currency,
      stock: data.stock,
      sort: data.sort,
      active: data.active,
    };

    let comboId = data.id;
    if (comboId) {
      const { error } = await supabase.from("combos").update(row).eq("id", comboId);
      if (error) return { ok: false, error: error.message };
      await supabase.from("combo_items").delete().eq("combo_id", comboId);
    } else {
      const { data: created, error } = await supabase
        .from("combos")
        .insert(row)
        .select("id")
        .single();
      if (error || !created) return { ok: false, error: error?.message ?? "Could not save." };
      comboId = (created as { id: string }).id;
    }

    const { error: itemError } = await supabase.from("combo_items").insert(
      data.items.map((item) => ({
        combo_id: comboId,
        product_id: item.product_id,
        name: item.name,
        image_url: item.image_url || null,
        qty: item.qty,
        suggested_unit_price: item.suggested_unit_price || data.suggested_unit_price,
      })) as never,
    );
    if (itemError) return { ok: false, error: itemError.message };
    return { ok: true };
  });

export const deleteCombo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { error } = await context.supabase.from("combos").delete().eq("id", data.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

/* --------------------------------------------------------- applications */

export const listSellerApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({ context }): Promise<{ admin: boolean; applications: SellerApplication[] }> => {
      const { supabase, userId } = context;
      if (!(await assertAdmin(supabase as never, userId)))
        return { admin: false, applications: [] };
      const { data } = await supabase
        .from("seller_applications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      return { admin: true, applications: (data ?? []) as SellerApplication[] };
    },
  );

function temporaryPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  const body = Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 10);
  return `Knl-${body}`;
}

/**
 * Approve or decline a seller application. Approval is the only path that
 * creates the login: it issues a temporary password, creates the storefront
 * and emails the seller their sign-in details.
 */
export const decideSellerApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        decision: z.enum(["approved", "declined"]),
        reason: z.string().trim().max(400).optional().or(z.literal("")),
      })
      .parse(input),
  )
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: boolean; error?: string; temp_password?: string; emailed?: boolean }> => {
      const { supabase, userId } = context;
      if (!(await assertAdmin(supabase as never, userId)))
        return { ok: false, error: "Admins only." };

      const { data: application } = await supabase
        .from("seller_applications")
        .select("id, user_id, email, full_name, business_name, region, city, about, status, wants_store, store_plan")
        .eq("id", data.id)
        .maybeSingle();
      if (!application) return { ok: false, error: "Application not found." };
      const app = application as {
        id: string;
        user_id: string | null;
        email: string;
        full_name: string;
        business_name: string;
        region: string;
        city: string | null;
        about: string;
        wants_store: boolean;
        store_plan: string;
      };

      let storeId: string | null = null;
      let sellerUserId = app.user_id;
      let tempPassword: string | undefined;
      let emailed = false;
      let storeHandle: string | null = null;

      if (data.decision === "approved" && !app.wants_store) return { ok:false,error:"This client did not request a store." };
      if (data.decision === "approved") {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const email = app.email.toLowerCase();
        tempPassword = temporaryPassword();

        if (!sellerUserId) {
          const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
            email,
            password: tempPassword,
            email_confirm: true,
            user_metadata: { contact_name: app.full_name },
          });
          sellerUserId = created?.user?.id ?? null;

          if (!sellerUserId) {
            // The email may already have an account — reuse it and reset the password.
            const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
            const match = list?.users?.find((u) => (u.email ?? "").toLowerCase() === email);
            if (!match) return { ok: false, error: createError?.message ?? "Could not create their login." };
            sellerUserId = match.id;
            // Self-registered users keep their own password.
            tempPassword = undefined;
          }
        } else {
          // Existing accounts retain their own password when a store is approved/reactivated.
          tempPassword = undefined;
        }

        await supabaseAdmin
          .from("profiles")
          .upsert({ id: sellerUserId, email, full_name: app.full_name } as never, {
            onConflict: "id",
          });

        const { ensureWorkspace } = await import("./workspace.server");
        // An approved store is an explicit admin decision, so the account is created
        // even when the seller also works for KnL.
        const partnerId = await ensureWorkspace(sellerUserId, { force: true });
        if (partnerId && ["ignite","engine","enterprise"].includes(app.store_plan)) {
          const { planPrice } = await import("./plans");
          await supabaseAdmin.from("partners").update({ plan:app.store_plan,plan_price:planPrice(app.store_plan) }).eq("id",partnerId);
        }
        const { data: existing } = await supabaseAdmin
          .from("storefronts")
          .select("id, handle")
          .eq("user_id", sellerUserId)
          .maybeSingle();
        if (existing) {
          storeId = (existing as { id: string }).id;
          storeHandle = (existing as { handle: string }).handle;
        } else {
          let handle = handleFrom(app.business_name);
          const { data: taken } = await supabaseAdmin
            .from("storefronts")
            .select("id")
            .eq("handle", handle)
            .maybeSingle();
          if (taken) handle = `${handle}-${Math.random().toString(36).slice(2, 6)}`;
          const { data: store, error } = await supabaseAdmin
            .from("storefronts")
            .insert({
              user_id: sellerUserId,
              handle,
              display_name: app.business_name,
              bio: app.about || null,
              location: [app.city, app.region].filter(Boolean).join(", ") || null,
              published: true,
            } as never)
            .select("id")
            .single();
          if (error || !store) return { ok: false, error: "Could not create their store." };
          storeId = (store as { id: string }).id;
          storeHandle = handle;
        }
      }

      const { error } = await supabase
        .from("seller_applications")
        .update({
          status: data.decision,
          user_id: sellerUserId,
          decline_reason: data.decision === "declined" ? data.reason || null : null,
          store_id: storeId,
          reviewed_at: new Date().toISOString(),
          reviewed_by: userId,
        })
        .eq("id", data.id);
      if (error) return { ok: false, error: error.message };

      if (data.decision === "approved" && tempPassword) {
        try {
          const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
          const site = "https://knlmall.knltechnologies.com";
          const result = await sendTemplateEmail("seller-approved", app.email, {
            templateData: {
              fullName: app.full_name,
              businessName: app.business_name,
              email: app.email,
              tempPassword,
              loginUrl: `${site}/auth`,
              storeUrl: storeHandle ? `${site}/market/${storeHandle}` : null,
            },
            idempotencyKey: `seller-approved-${app.id}-${Date.now()}`,
          });
          emailed = result.sent;
        } catch {
          emailed = false;
        }
      }

      return { ok: true, ...(tempPassword ? { temp_password: tempPassword } : {}), emailed };
    },
  );

/* ------------------------------------------------------------ checkout */

/** Starts a combo purchase. Uses Paystack when a key is configured. */
export const startComboCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        combo_id: z.string().uuid(),
        qty: z.coerce.number().int().min(1).max(50).default(1),
        callback_url: z.string().trim().max(400).optional().or(z.literal("")),
      })
      .parse(input),
  )
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: boolean; error?: string; checkout_url?: string; order_id?: string; manual?: boolean }> => {
      const { supabase, userId, claims } = context;

      const { data: status } = await supabase
        .from("seller_applications")
        .select("status")
        .eq("user_id", userId)
        .maybeSingle();
      if ((status as { status?: string } | null)?.status !== "approved")
        return { ok: false, error: "Your seller account needs to be approved before you can buy a combo." };

      const { data: combo } = await supabase
        .from("combos")
        .select("id, name, wholesale_price, currency, stock, active")
        .eq("id", data.combo_id)
        .maybeSingle();
      const row = combo as {
        id: string;
        name: string;
        wholesale_price: number;
        currency: string;
        stock: number;
        active: boolean;
      } | null;
      if (!row || !row.active) return { ok: false, error: "That combo is no longer available." };
      if (row.stock < data.qty) return { ok: false, error: "Not enough combos left in stock." };

      const email = (typeof claims["email"] === "string" ? claims["email"] : "") as string;
      const amount = Number(row.wholesale_price) * data.qty;
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: order, error } = await supabaseAdmin
        .from("combo_orders")
        .insert({
          buyer_id: userId,
          combo_id: row.id,
          buyer_email: email,
          qty: data.qty,
          amount,
          currency: row.currency,
        } as never)
        .select("id")
        .single();
      if (error || !order) return { ok: false, error: "Could not start this order." };
      const orderId = (order as { id: string }).id;

      const { getPaystackSecret } = await import("@/lib/paystack-keys.server");
    const secret = await getPaystackSecret();
      if (!secret) return { ok: true, order_id: orderId, manual: true };

      try {
        const response = await fetch("https://api.paystack.co/transaction/initialize", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${secret}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            amount: Math.round(amount * 100),
            currency: row.currency,
            reference: orderId,
            callback_url: data.callback_url || undefined,
            channels: ["mobile_money"],
            metadata: { order_id: orderId, combo: row.name },
          }),
        });
        const payload = (await response.json()) as {
          status?: boolean;
          data?: { authorization_url?: string };
        };
        const url = payload?.data?.authorization_url;
        if (!response.ok || !url) return { ok: true, order_id: orderId, manual: true };
        await supabaseAdmin.from("combo_orders").update({ payment_ref: orderId }).eq("id", orderId);
        return { ok: true, order_id: orderId, checkout_url: url };
      } catch {
        return { ok: true, order_id: orderId, manual: true };
      }
    },
  );

/** Admin confirms a manual payment and releases the units. */
export const confirmComboOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { supabase, userId } = context;
    if (!(await assertAdmin(supabase as never, userId)))
      return { ok: false, error: "Admins only." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { releaseComboOrder } = await import("@/lib/reseller.server");
    return releaseComboOrder(supabaseAdmin as never, data.id);
  });

/* --------------------------------------------------------------- stock */

export const getMyStock = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{ stock: StockItem[]; orders: ComboOrder[]; hasStore: boolean }> => {
      const { supabase, userId } = context;
      const [{ data: stock }, { data: orders }, { data: store }] = await Promise.all([
        supabase
          .from("reseller_inventory")
          .select(
            "id, name, description, image_url, suggested_price, currency, qty_total, qty_listed, qty_sold, listing_id, combo_id",
          )
          .eq("owner_id", userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("combo_orders")
          .select("id, combo_id, buyer_email, buyer_name, qty, amount, currency, status, released, payment_ref, created_at")
          .eq("buyer_id", userId)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase.from("storefronts").select("id").eq("user_id", userId).maybeSingle(),
      ]);
      return {
        stock: (stock ?? []) as StockItem[],
        orders: (orders ?? []) as ComboOrder[],
        hasStore: Boolean(store),
      };
    },
  );

/** Publishes some of the seller's owned units as a listing in their own store. */
export const listStockItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        qty: z.coerce.number().int().min(1).max(10_000),
        price: z.coerce.number().min(0).max(10_000_000),
        title: z.string().trim().min(2).max(120),
        description: z.string().trim().max(800).optional().or(z.literal("")),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { supabase, userId } = context;

    const { data: store } = await supabase
      .from("storefronts")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (!store) return { ok: false, error: "Your store is not ready yet." };

    const { data: item } = await supabase
      .from("reseller_inventory")
      .select("id, image_url, currency, qty_total, qty_listed, qty_sold, listing_id")
      .eq("id", data.id)
      .eq("owner_id", userId)
      .maybeSingle();
    if (!item) return { ok: false, error: "That stock item is not yours." };
    const row = item as {
      id: string;
      image_url: string | null;
      currency: string;
      qty_total: number;
      qty_listed: number;
      qty_sold: number;
      listing_id: string | null;
    };

    const available = row.qty_total - row.qty_listed - row.qty_sold;
    if (data.qty > available)
      return { ok: false, error: `You only have ${available} unlisted unit(s) left.` };

    const fields = {
      store_id: (store as { id: string }).id,
      title: data.title,
      description: data.description || null,
      price: data.price,
      currency: row.currency,
      image_url: row.image_url,
      kind: "product",
      stock: data.qty,
      condition: "new",
      active: true,
    };

    let listingId = row.listing_id;
    if (listingId) {
      const { error } = await supabase
        .from("store_services")
        .update({ ...fields, stock: data.qty + row.qty_listed })
        .eq("id", listingId)
        .eq("store_id", fields.store_id);
      if (error) return { ok: false, error: error.message };
    } else {
      const { data: created, error } = await supabase
        .from("store_services")
        .insert(fields as never)
        .select("id")
        .single();
      if (error || !created) return { ok: false, error: error?.message ?? "Could not list it." };
      listingId = (created as { id: string }).id;
    }

    const { error: stockError } = await supabase
      .from("reseller_inventory")
      .update({ qty_listed: row.qty_listed + data.qty, listing_id: listingId })
      .eq("id", row.id)
      .eq("owner_id", userId);
    if (stockError) return { ok: false, error: stockError.message };

    return { ok: true };
  });
