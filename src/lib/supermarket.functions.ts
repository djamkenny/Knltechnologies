import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

export interface SupermarketProduct {
  id: string;
  name: string;
  description: string | null;
  aisle: string;
  brand: string | null;
  unit: string | null;
  price: number;
  currency: string;
  image_url: string | null;
  stock: number;
  featured: boolean;
  sort: number;
  active: boolean;
  giveaway_product_id: string | null;
}

export interface SupermarketOrder {
  id: string;
  customer_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  note: string | null;
  items: {
    product_id: string;
    name: string;
    qty: number;
    unit_price: number;
    is_giveaway?: boolean;
    source_product_id?: string;
  }[];
  total: number;
  currency: string;
  status: string;
  created_at: string;
  rider_name?: string | null;
  rider_phone?: string | null;
  delivery_photo_url?: string | null;
}

const PRODUCT_COLUMNS =
  "id, name, description, aisle, brand, unit, price, currency, image_url, stock, featured, sort, active, giveaway_product_id";

/** Aisles offered in the supermarket manager. */
export const SUPERMARKET_AISLES = [
  "Bathroom",
  "Bedding",
  "Bundles",
  "Fashion",
  "Home & Living",
  "Kitchen",
  "Household",
  "Accessories",
  "General",
] as const;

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

/** Public shelf: every switched-on supermarket product. */
export const listSupermarketProducts = createServerFn({ method: "GET" }).handler(
  async (): Promise<SupermarketProduct[]> => {
    const { data } = await publicClient()
      .from("supermarket_products")
      .select(PRODUCT_COLUMNS)
      .eq("active", true)
      .order("sort", { ascending: true })
      .order("name", { ascending: true });
    return (data ?? []) as SupermarketProduct[];
  },
);

/** Public product detail: one switched-on product plus related items from its aisle. */
export const getSupermarketProduct = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(
    async ({
      data,
    }): Promise<{ product: SupermarketProduct | null; related: SupermarketProduct[] }> => {
      const client = publicClient();
      const { data: product } = await client
        .from("supermarket_products")
        .select(PRODUCT_COLUMNS)
        .eq("id", data.id)
        .eq("active", true)
        .maybeSingle();
      if (!product) return { product: null, related: [] };
      const { data: related } = await client
        .from("supermarket_products")
        .select(PRODUCT_COLUMNS)
        .eq("active", true)
        .eq("aisle", (product as SupermarketProduct).aisle)
        .neq("id", data.id)
        .order("sort", { ascending: true })
        .limit(8);
      return {
        product: product as SupermarketProduct,
        related: (related ?? []) as SupermarketProduct[],
      };
    },
  );

const orderSchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(60).optional().or(z.literal("")),
  address: z.string().trim().max(400).optional().or(z.literal("")),
  note: z.string().trim().max(1000).optional().or(z.literal("")),
  items: z
    .array(z.object({ product_id: z.string().uuid(), qty: z.coerce.number().int().min(1).max(99) }))
    .min(1)
    .max(60),
});

export type SupermarketOrderInput = z.input<typeof orderSchema>;

/** Public basket checkout: one order for the whole basket. */
export const submitSupermarketOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => orderSchema.parse(input))
  .handler(
    async ({ data }): Promise<{ ok: boolean; order_id?: string; total?: number; error?: string }> => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      const ids = data.items.map((i) => i.product_id);
      const { data: products } = await supabaseAdmin
        .from("supermarket_products")
        .select(PRODUCT_COLUMNS)
        .in("id", ids)
        .eq("active", true);

      const { listSheetProducts } = await import("./supermarket-sheet.server");
      const sheetRows = (await listSheetProducts()).filter((p) => ids.includes(p.id) && p.stock > 0);
      const rows = [...((products ?? []) as SupermarketProduct[]), ...sheetRows];
      if (rows.length === 0) return { ok: false, error: "Those items are no longer available." };

      const purchaseLines = data.items
        .map((line) => {
          const p = rows.find((r) => r.id === line.product_id);
          if (!p) return null;
          return {
            product_id: p.id,
            name: p.name,
            unit: p.unit,
            aisle: p.aisle,
            qty: line.qty,
            unit_price: Number(p.price ?? 0),
            line_total: Number(p.price ?? 0) * line.qty,
          };
        })
        .filter(Boolean) as {
        product_id: string;
        name: string;
        unit: string | null;
        aisle: string;
        qty: number;
        unit_price: number;
        line_total: number;
      }[];

      if (purchaseLines.length === 0) return { ok: false, error: "Those items are no longer available." };

      const giveawayIds = Array.from(
        new Set(rows.map((row) => row.giveaway_product_id).filter((id): id is string => Boolean(id))),
      );
      const { data: giveawayProducts } = giveawayIds.length
        ? await supabaseAdmin
            .from("supermarket_products")
            .select(PRODUCT_COLUMNS)
            .in("id", giveawayIds)
            .eq("active", true)
            .gt("stock", 0)
        : { data: [] };
      const giveawayRows = (giveawayProducts ?? []) as SupermarketProduct[];
      const giftLines = rows.flatMap((source) => {
        if (!source.giveaway_product_id) return [];
        const gift = giveawayRows.find((row) => row.id === source.giveaway_product_id);
        if (!gift) return [];
        return [{
          product_id: gift.id,
          name: gift.name,
          unit: gift.unit,
          aisle: gift.aisle,
          qty: 1,
          unit_price: 0,
          line_total: 0,
          is_giveaway: true,
          source_product_id: source.id,
        }];
      });
      const lines = [...purchaseLines, ...giftLines];

      const total = purchaseLines.reduce((sum, l) => sum + l.line_total, 0);
      const currency = rows[0]?.currency ?? "GHS";

      const { data: order, error } = await supabaseAdmin
        .from("supermarket_orders")
        .insert({
          customer_name: data.customer_name,
          email: data.email,
          phone: data.phone || null,
          address: data.address || null,
          note: data.note || null,
          items: lines as never,
          total,
          currency,
        })
        .select("id")
        .single();

      if (error || !order) return { ok: false, error: "Could not place your order. Try again." };

      return { ok: true, order_id: order.id, total };
    },
  );

/* ---------------------------------------------------------------- manager */

const productSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1200).optional().or(z.literal("")),
  aisle: z.string().trim().min(2).max(60),
  brand: z.string().trim().max(80).optional().or(z.literal("")),
  unit: z.string().trim().max(40).optional().or(z.literal("")),
  price: z.coerce.number().min(0).max(10_000_000),
  currency: z.enum(["GHS", "USD"]).default("GHS"),
  image_url: z.string().trim().max(600).optional().or(z.literal("")),
  stock: z.coerce.number().int().min(0).max(1_000_000).default(0),
  featured: z.boolean().default(false),
  sort: z.coerce.number().int().min(0).max(9999).default(0),
  active: z.boolean().default(true),
  giveaway_product_id: z.string().uuid().nullable().optional(),
});

export type SupermarketProductInput = z.input<typeof productSchema>;

/** Everything the manager needs: full catalogue + recent orders. */
export const getSupermarketDesk = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{ manager: boolean; products: SupermarketProduct[]; orders: SupermarketOrder[] }> => {
      const { data: allowed } = await context.supabase.rpc("is_supermarket_manager");
      if (!allowed) return { manager: false, products: [], orders: [] };

      const [{ data: products }, { data: orders }] = await Promise.all([
        context.supabase
          .from("supermarket_products")
          .select(PRODUCT_COLUMNS)
          .order("aisle", { ascending: true })
          .order("sort", { ascending: true }),
        context.supabase
          .from("supermarket_orders")
          .select("id, customer_name, email, phone, address, note, items, total, currency, status, created_at, rider_name, rider_phone, delivery_photo_url")
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      return {
        manager: true,
        products: (products ?? []) as SupermarketProduct[],
        orders: (orders ?? []) as unknown as SupermarketOrder[],
      };
    },
  );

/** Create or update one product. RLS lets only the supermarket manager through. */
export const saveSupermarketProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => productSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const row = {
      name: data.name,
      description: data.description || null,
      aisle: data.aisle,
      brand: data.brand || null,
      unit: data.unit || null,
      price: data.price,
      currency: data.currency,
      image_url: data.image_url || null,
      stock: data.stock,
      featured: data.featured,
      sort: data.sort,
      active: data.active,
      giveaway_product_id: data.giveaway_product_id && data.giveaway_product_id !== data.id
        ? data.giveaway_product_id
        : null,
    };

    const { error } = data.id
      ? await context.supabase.from("supermarket_products").update(row).eq("id", data.id)
      : await context.supabase.from("supermarket_products").insert(row);

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

export const deleteSupermarketProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { error } = await context.supabase
      .from("supermarket_products")
      .delete()
      .eq("id", data.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

export const setSupermarketOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["new", "packing", "out_for_delivery", "completed", "cancelled"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { error } = await context.supabase
      .from("supermarket_orders")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

/* ---------------------------------------------------------------- tracking */

/** Public order tracking: needs the order ID plus the buyer's email or phone. */
export const trackSupermarketOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({ id: z.string().trim().uuid(), contact: z.string().trim().min(3).max(160) })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: o } = await supabaseAdmin
      .from("supermarket_orders")
      .select("id, customer_name, email, phone, items, total, currency, status, created_at, updated_at, rider_name, rider_phone, delivery_photo_url")
      .eq("id", data.id)
      .maybeSingle();
    const digits = (s: string | null) => (s ?? "").replace(/\D/g, "").slice(-9);
    const c = data.contact.toLowerCase();
    const match =
      o &&
      ((o.email ?? "").toLowerCase() === c || (digits(o.phone) && digits(o.phone) === digits(c)));
    if (!o || !match) return { ok: false as const, error: "No order matches that ID and contact." };
    return {
      ok: true as const,
      order: {
        id: o.id,
        customer_name: o.customer_name,
        items: (o.items ?? []) as { name: string; qty: number; unit_price: number; is_giveaway?: boolean }[],
        total: Number(o.total),
        currency: o.currency,
        status: o.status,
        created_at: o.created_at,
        updated_at: o.updated_at,
        rider_name: o.rider_name,
        rider_phone: o.rider_phone,
        delivery_photo_url: o.delivery_photo_url,
      },
    };
  });

/** Manager: set dispatch rider and delivery proof photo on an order. */
export const setSupermarketOrderDispatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        rider_name: z.string().trim().max(80).nullable(),
        rider_phone: z.string().trim().max(30).nullable(),
        delivery_photo_url: z.string().trim().max(600).nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { id, ...patch } = data;
    const { error } = await context.supabase.from("supermarket_orders").update(patch).eq("id", id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

/** Public: product ids recently bought (no buyer data), most-bought first. */
export const listRecentlyPurchased = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("supermarket_orders")
    .select("items, status")
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(200);
  const counts = new Map<string, number>();
  for (const o of data ?? []) {
    for (const it of ((o.items ?? []) as { product_id?: string; qty?: number; is_giveaway?: boolean }[])) {
      if (!it.product_id || it.is_giveaway) continue;
      counts.set(it.product_id, (counts.get(it.product_id) ?? 0) + Number(it.qty ?? 1));
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id, qty]) => ({ id, qty }));
});
