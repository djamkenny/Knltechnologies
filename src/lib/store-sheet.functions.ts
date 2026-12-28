import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { marketingPartner } from "@/lib/marketing.functions";
import type { SheetProduct } from "@/lib/sheet-import.server";

const urlSchema = z.object({
  url: z.string().trim().min(5).max(600),
  save_link: z.boolean().default(true),
});

export interface SheetPreview {
  ok: boolean;
  products?: SheetProduct[];
  error?: string;
}

/** Preview the products a public Google Sheet would import. Any signed-in user. */
export const previewSheetLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => urlSchema.parse(input))
  .handler(async ({ data }): Promise<SheetPreview> => {
    const { fetchSheetProducts } = await import("@/lib/sheet-import.server");
    const result = await fetchSheetProducts(data.url);
    return result.ok
      ? { ok: true, products: result.products }
      : { ok: false, error: result.error };
  });

export interface SheetImportResult {
  ok: boolean;
  added?: number;
  updated?: number;
  total?: number;
  error?: string;
}

/** Store owner: import the sheet's rows as listings on their own storefront. */
export const importStoreSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => urlSchema.parse(input))
  .handler(async ({ data, context }): Promise<SheetImportResult> => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "store");
    const { supabase, userId } = context;

    const { data: store } = await supabase
      .from("storefronts")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (!store) return { ok: false, error: "Save your storefront first, then import a spreadsheet." };
    const storeId = (store as { id: string }).id;

    const { fetchSheetProducts } = await import("@/lib/sheet-import.server");
    const fetched = await fetchSheetProducts(data.url);
    if (!fetched.ok) return { ok: false, error: fetched.error };

    const { data: existing } = await supabase
      .from("store_services")
      .select("id, title")
      .eq("store_id", storeId);
    const byTitle = new Map(
      ((existing ?? []) as { id: string; title: string }[]).map((s) => [s.title.trim().toLowerCase(), s.id]),
    );

    const updates: { id: string; row: Record<string, unknown> }[] = [];
    const inserts: Record<string, unknown>[] = [];
    fetched.products.forEach((p, i) => {
      const row = {
        title: p.name,
        description: p.description,
        price: p.price,
        currency: p.currency,
        image_url: p.image_url,
        images: p.image_url ? [p.image_url] : [],
        category: p.category,
        stock: p.stock,
        kind: "product",
        active: true,
      };
      const match = byTitle.get(p.name.trim().toLowerCase());
      if (match) updates.push({ id: match, row });
      else inserts.push({ ...row, store_id: storeId, sort: 1000 + i });
    });

    if (inserts.length) {
      const { resolveCallerScope } = await import("@/lib/account-scope.server");
      const { planContextFor, assertWithinLimit, PlanLimitError } = await import(
        "@/lib/entitlements.server"
      );
      const ctx = await planContextFor(await resolveCallerScope(supabase, userId));
      const { count } = await supabase
        .from("store_services")
        .select("id", { count: "exact", head: true })
        .eq("store_id", storeId);
      try {
        assertWithinLimit(ctx, "listings", Number(count ?? 0) + inserts.length, "Mall listings");
      } catch (e) {
        if (e instanceof PlanLimitError) return { ok: false, error: e.message };
        throw e;
      }
    }

    let updated = 0;
    for (const u of updates) {
      const { error } = await supabase.from("store_services").update(u.row as never).eq("id", u.id);
      if (!error) updated += 1;
    }
    let added = 0;
    if (inserts.length) {
      const { error } = await supabase.from("store_services").insert(inserts as never);
      if (error) return { ok: false, error: `Could not import listings: ${error.message}` };
      added = inserts.length;
    }

    if (data.save_link) {
      await supabase.from("storefronts").update({ sheet_url: data.url } as never).eq("id", storeId);
    }
    return { ok: true, added, updated, total: fetched.products.length };
  });

/** Admin: import the sheet's rows into the Home & Style catalogue. */
export const importHomeStyleSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => urlSchema.parse(input))
  .handler(async ({ data, context }): Promise<SheetImportResult> => {
    await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { fetchSheetProducts } = await import("@/lib/sheet-import.server");
    const fetched = await fetchSheetProducts(data.url);
    if (!fetched.ok) return { ok: false, error: fetched.error };

    const { data: existing } = await supabaseAdmin
      .from("supermarket_products")
      .select("id, name");
    const byName = new Map(
      ((existing ?? []) as { id: string; name: string }[]).map((p) => [p.name.trim().toLowerCase(), p.id]),
    );

    const updates: { id: string; row: Record<string, unknown> }[] = [];
    const inserts: Record<string, unknown>[] = [];
    fetched.products.forEach((p, i) => {
      const row = {
        name: p.name,
        description: p.description,
        aisle: p.category && p.category.length >= 2 ? p.category : "General",
        price: p.price,
        currency: p.currency,
        image_url: p.image_url,
        stock: p.stock ?? 0,
        active: true,
      };
      const match = byName.get(p.name.trim().toLowerCase());
      if (match) updates.push({ id: match, row });
      else inserts.push({ ...row, sort: 1000 + i });
    });

    let updated = 0;
    for (const u of updates) {
      const { error } = await supabaseAdmin.from("supermarket_products").update(u.row as never).eq("id", u.id);
      if (!error) updated += 1;
    }
    let added = 0;
    if (inserts.length) {
      const { error } = await supabaseAdmin.from("supermarket_products").insert(inserts as never);
      if (error) return { ok: false, error: `Could not import products: ${error.message}` };
      added = inserts.length;
    }

    const { syncHomeStyleQueue } = await import("@/lib/home-style-automation.server");
    await syncHomeStyleQueue();
    return { ok: true, added, updated, total: fetched.products.length };
  });
