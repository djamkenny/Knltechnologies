import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

export interface KnlAd {
  id: string; title: string; image_url: string; link_url: string; label: string;
  active: boolean; sort_order: number; created_at: string;
}
const cols = "id, title, image_url, link_url, label, active, sort_order, created_at";

/** Public: active ads for the /reels side rail. */
export const listPublicAds = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const sb = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: { fetch: (input, init) => {
      const h = new Headers(init?.headers);
      if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
      h.set("apikey", key);
      return fetch(input, { ...init, headers: h });
    } },
  });
  const { data } = await sb.from("knl_ads").select(cols).eq("active", true)
    .order("sort_order", { ascending: false }).order("created_at", { ascending: false }).limit(12);
  return (data ?? []) as KnlAd[];
});

async function assertAdmin(supabase: unknown, userId: string) {
  const { data } = await (supabase as { rpc: (n: string, a: object) => Promise<{ data: boolean | null }> })
    .rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
}

export interface MallProductOption {
  id: string; title: string; price: number | null; currency: string;
  image_url: string; store_name: string; url: string;
}

/** Admin: active mall listings with photos, for turning into reel ads. */
export const listMallProductsForAds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("store_services")
      .select("id, title, price, currency, image_url, storefronts(handle, display_name)")
      .eq("active", true)
      .not("image_url", "is", null)
      .order("created_at", { ascending: false })
      .limit(300);
    return ((data ?? []) as Array<{
      id: string; title: string; price: number | null; currency: string | null; image_url: string | null;
      storefronts: { handle: string; display_name: string } | null;
    }>)
      .filter((r) => r.image_url && r.storefronts?.handle)
      .map((r) => ({
        id: r.id,
        title: r.title,
        price: r.price,
        currency: r.currency ?? "GHS",
        image_url: r.image_url!,
        store_name: r.storefronts!.display_name,
        url: `/market/${r.storefronts!.handle}/listing/${r.id}`,
      })) as MallProductOption[];
  });

/** Admin: every ad, on or off. */
export const listAllAds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data } = await context.supabase.from("knl_ads").select(cols)
      .order("sort_order", { ascending: false }).order("created_at", { ascending: false }).limit(100);
    return (data ?? []) as KnlAd[];
  });

const adInput = z.object({
  title: z.string().max(120).default(""),
  image_url: z.string().min(5).max(600),
  link_url: z.string().max(600).default(""),
  label: z.string().max(40).default("KnL Ad"),
  sort_order: z.number().int().min(0).max(999).default(0),
});

/** Admin: create an ad. */
export const createAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => adInput.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("knl_ads").insert({
      title: data.title, image_url: data.image_url, link_url: data.link_url,
      label: data.label, sort_order: data.sort_order, active: true,
    });
    return { ok: !error, error: error?.message ?? null };
  });

/** Admin: edit, switch on/off, or remove an ad. */
export const updateAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    id: z.string().uuid(),
    action: z.enum(["toggle", "delete", "save"]),
    patch: adInput.partial().optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const q = context.supabase.from("knl_ads");
    if (data.action === "delete") {
      const { error } = await q.delete().eq("id", data.id);
      return { ok: !error };
    }
    if (data.action === "toggle") {
      const { data: row } = await q.select("active").eq("id", data.id).maybeSingle();
      if (!row) return { ok: false };
      const { error } = await q.update({ active: !row.active, updated_at: new Date().toISOString() }).eq("id", data.id);
      return { ok: !error };
    }
    type AdUpdate = Database["public"]["Tables"]["knl_ads"]["Update"];
    const p = data.patch ?? {};
    const patch: AdUpdate = { updated_at: new Date().toISOString() };
    if (p.title !== undefined) patch.title = p.title;
    if (p.image_url !== undefined) patch.image_url = p.image_url;
    if (p.link_url !== undefined) patch.link_url = p.link_url;
    if (p.label !== undefined) patch.label = p.label;
    if (p.sort_order !== undefined) patch.sort_order = p.sort_order;
    const { error } = await q.update(patch).eq("id", data.id);
    return { ok: !error };
  });
