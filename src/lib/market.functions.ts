import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  issuesToFieldErrors,
  isValidUrl,
  normalizeHandle,
  normalizeUrl,
  type FieldErrors,
} from "@/lib/market-normalize";
import type { Database } from "@/integrations/supabase/types";

export interface StoreService {
  id: string;
  store_id: string;
  title: string;
  description: string | null;
  price: number;
  currency: string;
  delivery_time: string | null;
  image_url: string | null;
  images: string[];
  tags: string[];
  sort: number;
  active: boolean;
  kind: string;
  category: string | null;
  stock: number | null;
  condition: string | null;
  sizes?: string[];
  colours?: string[];
  made_to_order?: boolean;
  available_today?: boolean;
  updated_at: string;
}

export interface Storefront {
  id: string;
  user_id: string;
  handle: string;
  display_name: string;
  tagline: string | null;
  bio: string | null;
  avatar_url: string | null;
  background_url: string | null;
  music_url: string | null;
  accent: string;
  card_style: string;
  /** Seller's own highlight colour as #rrggbb; blank falls back to the accent preset. */
  brand_color?: string | null;
  /** True when the store page should use a light background instead of the dark one. */
  light_mode?: boolean | null;
  /** Typography used throughout the public store and listing details. */
  font_style?: string | null;
  music_autoplay: boolean;
  location: string | null;
  /** Short public description of the merchant's type of business. */
  business_type?: string | null;
  /** Public mall category (food, fashion, home-style, services). */
  mall_category?: string | null;
  /** Free-text opening hours shown on the store page. */
  opening_hours?: string | null;
  published: boolean;
  /** Public contact number: also used for seller order notifications. */
  whatsapp_number?: string | null;
  notify_rule?: string;
  /** Seller-only order webhook (never returned on public reads). */
  google_script_url?: string | null;
  /** Seller-only product spreadsheet link (never returned on public reads). */
  sheet_url?: string | null;
}

export interface StoreBundle {
  store: Storefront;
  services: StoreService[];
  reviews: StoreReview[];
}

export interface StoreReview {
  id: string;
  service_id: string | null;
  customer_name: string;
  rating: number;
  body: string;
  created_at: string;
  service_title: string | null;
}

const STORE_COLUMNS =
  "id, user_id, handle, display_name, tagline, bio, avatar_url, background_url, music_url, accent, card_style, brand_color, light_mode, font_style, music_autoplay, location, business_type, mall_category, opening_hours, published, whatsapp_number";
const SERVICE_COLUMNS =
  "id, store_id, title, description, price, currency, delivery_time, image_url, images, tags, sort, active, kind, category, stock, condition, sizes, colours, made_to_order, available_today, updated_at";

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

/** Public discovery feed: every published storefront with a service count. */
export const listStorefronts = createServerFn({ method: "GET" }).handler(async () => {
  const db = publicClient();
  const [{ data: stores }, { data: services }] = await Promise.all([
    db.from("storefronts").select(STORE_COLUMNS).eq("published", true).order("created_at", { ascending: false }),
    db.from("store_services").select("store_id, title, price, currency, category, kind").eq("active", true),
  ]);
  const rows = (stores ?? []) as unknown as Storefront[];
  const svc = (services ?? []) as unknown as {
    store_id: string;
    title: string;
    price: number;
    currency: string;
    category: string | null;
    kind: string;
  }[];
  return rows
    .map((store) => {
      const mine = svc.filter((s) => s.store_id === store.id);
      return {
        store,
        serviceCount: mine.length,
        preview: mine.slice(0, 3).map((s) => s.title),
        categories: Array.from(
          new Set(mine.map((s) => s.category?.trim() || (s.kind === "product" ? "Products" : "Services"))),
        ),
        from: mine.length ? Math.min(...mine.map((s) => s.price)) : null,
        currency: mine[0]?.currency ?? "GHS",
      };
    })
    // Stocked stores lead the feed, but newly opened stores stay visible.
    .sort((a, b) => (b.serviceCount > 0 ? 1 : 0) - (a.serviceCount > 0 ? 1 : 0));
});


export interface MarketDeal {
  id: string;
  title: string;
  price: number;
  currency: string;
  image: string | null;
  kind: string;
  category: string | null;
  condition: string | null;
  stock: number | null;
  handle: string;
  seller: string;
}

/** Flat ticker feed: active listings across every published storefront. */
export const listMarketDeals = createServerFn({ method: "GET" }).handler(
  async (): Promise<MarketDeal[]> => {
    const db = publicClient();
    const { data: stores } = await db
      .from("storefronts")
      .select("id, handle, display_name")
      .eq("published", true);
    const shops = (stores ?? []) as unknown as {
      id: string;
      handle: string;
      display_name: string;
    }[];
    if (!shops.length) return [];
    const { data: services } = await db
      .from("store_services")
      .select(
        "id, store_id, title, price, currency, image_url, images, kind, category, condition, stock, sort",
      )
      .eq("active", true)
      .in(
        "store_id",
        shops.map((s) => s.id),
      )
      .order("sort", { ascending: true })
      .limit(60);
    const rows = (services ?? []) as unknown as (StoreService & { store_id: string })[];
    return rows
      .map((s) => {
        const shop = shops.find((x) => x.id === s.store_id);
        if (!shop) return null;
        return {
          id: s.id,
          title: s.title,
          price: s.price,
          currency: s.currency,
          image: s.image_url ?? (Array.isArray(s.images) ? (s.images[0] ?? null) : null),
          kind: s.kind,
          category: s.category,
          condition: s.condition,
          stock: s.stock,
          handle: shop.handle,
          seller: shop.display_name,
        } satisfies MarketDeal;
      })
      .filter((d): d is MarketDeal => d !== null);
  },
);



/** Published store handle for a branded short link, or null when no such store is live. */
export const findStoreHandle = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z.object({ handle: z.string().min(1).max(40) }).parse(input),
  )
  .handler(async ({ data }): Promise<string | null> => {
    const { data: store } = await publicClient()
      .from("storefronts")
      .select("handle")
      .eq("handle", data.handle.toLowerCase())
      .eq("published", true)
      .maybeSingle();
    return (store as { handle: string } | null)?.handle ?? null;
  });

/** Public storefront by handle. */
export const getStorefront = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z.object({ handle: z.string().min(1).max(40) }).parse(input),
  )
  .handler(async ({ data }): Promise<StoreBundle | null> => {
    const db = publicClient();
    const { data: store } = await db
      .from("storefronts")
      .select(STORE_COLUMNS)
      .eq("handle", data.handle.toLowerCase())
      .eq("published", true)
      .maybeSingle();
    if (!store) return null;
    const storeId = (store as unknown as { id: string }).id;
    const [{ data: services }, { data: reviews }] = await Promise.all([
      db.from("store_services").select(SERVICE_COLUMNS).eq("store_id", storeId).eq("active", true).order("sort", { ascending: true }),
      (db as any).from("store_reviews").select("id, service_id, customer_name, rating, body, created_at").eq("store_id", storeId).eq("published", true).order("created_at", { ascending: false }),
    ]);
    const serviceRows = (services ?? []) as unknown as StoreService[];
    return {
      store: store as unknown as Storefront,
      services: serviceRows,
      reviews: ((reviews ?? []) as Omit<StoreReview, "service_title">[]).map((review) => ({
        ...review,
        service_title: serviceRows.find((service) => service.id === review.service_id)?.title ?? null,
      })),
    };
  });

/** The signed-in user's own store (published or not) plus its services. */
export const getMyStore = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StoreBundle | null> => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "store");
    const { supabase, userId } = context;
    const { data: store } = await supabase
      .from("storefronts")
      .select(`${STORE_COLUMNS}, notify_rule, google_script_url, sheet_url`)
      .eq("user_id", userId)
      .maybeSingle();
    if (!store) return null;
    const { data: services } = await supabase
      .from("store_services")
      .select(SERVICE_COLUMNS)
      .eq("store_id", (store as unknown as { id: string }).id)
      .order("sort", { ascending: true });
    return {
      store: store as unknown as Storefront,
      services: (services ?? []) as unknown as StoreService[],
      reviews: [],
    };
  });

const handleSchema = z
  .string()
  .transform((v) => normalizeHandle(v))
  .pipe(
    z
      .string()
      .min(3, "Handle must be at least 3 characters.")
      .max(30, "Handle must be 30 characters or fewer.")
      .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and dashes only"),
  );

const linkSchema = z
  .string()
  .max(600)
  .nullable()
  .default(null)
  .transform((v) => {
    const n = v == null ? "" : normalizeUrl(v);
    return n ? n : null;
  })
  .refine((v) => v == null || isValidUrl(v), {
    message: "Paste a web address like example.com/page",
  });

const storeSchema = z.object({
  handle: handleSchema,
  display_name: z.string().min(1, "Add a display name for your store.").max(80),
  tagline: z.string().max(140).nullable().default(null),
  bio: z.string().max(1200).nullable().default(null),
  avatar_url: linkSchema,
  background_url: linkSchema,
  music_url: linkSchema,
  accent: z.enum(["aurora", "solar", "nebula", "void"]).default("aurora"),
  card_style: z.enum(["holo", "orbit", "monolith", "shard", "prism", "circuit", "veil", "terminal"]).default("holo"),
  brand_color: z
    .string()
    .max(9)
    .default("")
    .transform((v) => (v ?? "").trim())
    .refine((v) => v === "" || /^#[0-9a-fA-F]{6}$/.test(v), {
      message: "Pick a colour, e.g. #22D3EE",
    }),
  light_mode: z.boolean().default(false),
  font_style: z.enum(["modern", "editorial", "rounded", "mono"]).default("modern"),
  music_autoplay: z.boolean().default(true),
  location: z.string().max(80).nullable().default(null),
  business_type: z.string().max(100).nullable().default(null),
  mall_category: z.enum(["food", "fashion", "home-style", "services"]).nullable().default(null),
  opening_hours: z.string().max(200).nullable().default(null),
  published: z.boolean().default(true),
  whatsapp_number: z
    .string()
    .max(30)
    .nullable()
    .default(null)
    .transform((v) => {
      const cleaned = (v ?? "").replace(/[^\d+]/g, "");
      return cleaned ? cleaned : null;
    })
    .refine((v) => v == null || /^\+?\d{7,15}$/.test(v), {
      message: "Use a full WhatsApp number, e.g. +233201234567",
    }),
  notify_rule: z.enum(["whatsapp", "email", "both"]).default("whatsapp"),
  /** Optional per-store order webhook; null when unset — never defaulted. */
  google_script_url: linkSchema,
});

/** Create or update the caller's own storefront. */
export const saveMyStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => storeSchema.safeParse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "store");
    if (!data.success) {
      const fieldErrors = issuesToFieldErrors(data.error.issues);
      const first = Object.values(fieldErrors)[0] ?? "Check your store details.";
      return { ok: false, error: first, fieldErrors, store: null };
    }
    const store = data.data;
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("storefronts")
      .upsert({ ...store, user_id: userId } as never, { onConflict: "user_id" });
    if (error)
      return error.code === "23505"
        ? {
            ok: false,
            error: "That handle is already taken.",
            fieldErrors: { handle: "That handle is already taken." },
            store: null,
          }
        : {
            ok: false,
            error: `Could not save your store: ${error.message}`,
            fieldErrors: {} as Record<string, string>,
            store: null,
          };
    return { ok: true, error: null, fieldErrors: {} as Record<string, string>, store };
  });


/** Add a service to the caller's own store. */
export const saveMyService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().nullable().default(null),
        title: z.string().trim().min(1, "Give the service a title.").max(120),
        description: z.string().max(800).nullable().default(null),
        price: z.coerce.number().min(0, "Price cannot be negative.").default(0),
        currency: z.enum(["GHS", "USD"]).default("GHS"),
        delivery_time: z.string().max(60).nullable().default(null),
        image_url: z
          .string()
          .max(600)
          .nullable()
          .default(null)
          .transform((v) => (v ? normalizeUrl(v) : null))
          .refine((v) => v === null || v.startsWith("/") || isValidUrl(v), {
            message: "Paste a web address like example.com/photo.jpg",
          }),
        images: z
          .array(z.string().max(600))
          .max(8, "Up to 8 photos per listing.")
          .default([])
          .transform((v) => v.map((u) => normalizeUrl(u)).filter(Boolean))
          .refine((v) => v.every((u) => u.startsWith("/") || isValidUrl(u)), {
            message: "One of the gallery photos is not a valid link.",
          }),
        tags: z.array(z.string().max(24)).max(6).default([]),
        active: z.boolean().default(true),
        kind: z.enum(["service", "product"]).default("service"),
        category: z.string().max(60).nullable().default(null),
        stock: z.coerce.number().int().min(0).nullable().default(null),
        condition: z.enum(["new", "refurbished", "used"]).nullable().default(null),
        sizes: z.array(z.string().trim().max(20)).max(20).default([]),
        colours: z.array(z.string().trim().max(30)).max(20).default([]),
        made_to_order: z.boolean().default(false),
        available_today: z.boolean().default(true),
      })
      .safeParse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "store");
    if (!data.success) {
      const fieldErrors = issuesToFieldErrors(data.error.issues);
      return {
        ok: false,
        error: Object.values(fieldErrors)[0] ?? "Check the service details.",
        fieldErrors,
      };
    }
    const { supabase, userId } = context;
    const { data: store, error: storeError } = await supabase
      .from("storefronts")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (storeError)
      return {
        ok: false,
        error: `Could not reach your store: ${storeError.message}`,
        fieldErrors: {} as FieldErrors,
      };
    if (!store)
      return {
        ok: false,
        error: "Save your storefront first, then add services.",
        fieldErrors: {} as FieldErrors,
      };
    const { id, ...fields } = data.data;
    const storeId = (store as { id: string }).id;

    if (!id) {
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
        assertWithinLimit(ctx, "listings", Number(count ?? 0), "Mall listings");
      } catch (e) {
        if (e instanceof PlanLimitError)
          return { ok: false, error: e.message, fieldErrors: {} as FieldErrors };
        throw e;
      }
    }

    const { error } = id
      ? await supabase.from("store_services").update(fields).eq("id", id).eq("store_id", storeId)
      : await supabase.from("store_services").insert({ ...fields, store_id: storeId });
    if (error)
      return {
        ok: false,
        error: `Could not save this service: ${error.message}`,
        fieldErrors: {} as FieldErrors,
      };
    return { ok: true, error: null, fieldErrors: {} as FieldErrors };
  });

/** Publish or hide one of the caller's own listings. */
export const setMyServiceActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), active: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "store");
    const { error } = await context.supabase
      .from("store_services")
      .update({ active: data.active })
      .eq("id", data.id);
    if (error) return { ok: false, error: "Could not update this listing." };
    return { ok: true, error: null };
  });

/** Remove one of the caller's own services. */
export const deleteMyService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "store");
    const { error } = await context.supabase.from("store_services").delete().eq("id", data.id);
    if (error) return { ok: false, error: "Could not remove this service." };
    return { ok: true, error: null };
  });

/** Record a buyer tapping the WhatsApp contact button on a listing or storefront. */
export const recordContactClick = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        handle: z.string().min(1).max(40),
        service_id: z.string().uuid().nullable().default(null),
        channel: z.enum(["whatsapp"]).default("whatsapp"),
        referrer: z.string().max(300).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const db = publicClient();
    const { data: store } = await db
      .from("storefronts")
      .select("id")
      .eq("handle", data.handle.toLowerCase())
      .eq("published", true)
      .maybeSingle();
    if (!store) return { ok: false };
    await db.from("contact_clicks").insert({
      store_id: (store as { id: string }).id,
      service_id: data.service_id,
      channel: data.channel,
      referrer: data.referrer,
    });
    return { ok: true };
  });

export interface ContactClickStats {
  total: number;
  last7: number;
  last30: number;
  perStore: {
    store_id: string;
    handle: string;
    display_name: string;
    clicks: number;
    last_at: string | null;
  }[];
  perListing: { service_id: string; title: string; clicks: number }[];
  recent: { at: string; store: string; listing: string | null }[];
}

/** WhatsApp contact clicks: admins see every store, sellers see only their own. */
export const getContactClickStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ContactClickStats> => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "store");
    const { supabase } = context;
    const { data: clicks } = await supabase
      .from("contact_clicks")
      .select("store_id, service_id, created_at")
      .order("created_at", { ascending: false })
      .limit(2000);
    const rows = (clicks ?? []) as unknown as {
      store_id: string;
      service_id: string | null;
      created_at: string;
    }[];
    if (!rows.length)
      return { total: 0, last7: 0, last30: 0, perStore: [], perListing: [], recent: [] };

    const storeIds = Array.from(new Set(rows.map((r) => r.store_id)));
    const serviceIds = Array.from(
      new Set(rows.map((r) => r.service_id).filter((v): v is string => Boolean(v))),
    );
    const [{ data: stores }, { data: services }] = await Promise.all([
      supabase.from("storefronts").select("id, handle, display_name").in("id", storeIds),
      serviceIds.length
        ? supabase.from("store_services").select("id, title").in("id", serviceIds)
        : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    ]);
    const storeMap = new Map(
      ((stores ?? []) as unknown as { id: string; handle: string; display_name: string }[]).map(
        (s) => [s.id, s],
      ),
    );
    const serviceMap = new Map(
      ((services ?? []) as unknown as { id: string; title: string }[]).map((s) => [s.id, s.title]),
    );

    const now = Date.now();
    const within = (r: { created_at: string }, days: number) =>
      now - new Date(r.created_at).getTime() <= days * 86_400_000;

    const perStore = storeIds
      .map((id) => {
        const mine = rows.filter((r) => r.store_id === id);
        const s = storeMap.get(id);
        return {
          store_id: id,
          handle: s?.handle ?? "—",
          display_name: s?.display_name ?? "Unknown store",
          clicks: mine.length,
          last_at: mine[0]?.created_at ?? null,
        };
      })
      .sort((a, b) => b.clicks - a.clicks);

    const perListing = serviceIds
      .map((id) => ({
        service_id: id,
        title: serviceMap.get(id) ?? "Removed listing",
        clicks: rows.filter((r) => r.service_id === id).length,
      }))
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 10);

    return {
      total: rows.length,
      last7: rows.filter((r) => within(r, 7)).length,
      last30: rows.filter((r) => within(r, 30)).length,
      perStore,
      perListing,
      recent: rows.slice(0, 12).map((r) => ({
        at: r.created_at,
        store: storeMap.get(r.store_id)?.display_name ?? "Unknown store",
        listing: r.service_id ? (serviceMap.get(r.service_id) ?? null) : null,
      })),
    };
  });
