import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

export interface Reel {
  id: string; title: string; caption: string; business_name: string; video_url: string; thumbnail_url: string | null;
  status: string; created_at: string; source_content_id: string | null;
}
const cols = "id, title, caption, business_name, video_url, thumbnail_url, status, created_at, source_content_id";

/** Public: approved reels for the /reels page. */
export const listPublicReels = createServerFn({ method: "GET" }).handler(async () => {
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
  const { data } = await sb.from("public_reels").select(cols).eq("status", "approved")
    .order("sort_order", { ascending: false }).order("created_at", { ascending: false }).limit(60);
  return (data ?? []) as Reel[];
});

async function assertAdmin(supabase: unknown, userId: string) {
  const { data } = await (supabase as { rpc: (n: string, a: object) => Promise<{ data: boolean | null }> })
    .rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
}

/** Admin: every reel, any status. */
export const listAllReels = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data } = await context.supabase.from("public_reels").select(cols).order("created_at", { ascending: false }).limit(200);
    return (data ?? []) as Reel[];
  });

/** Admin: publish a KnL video straight to reels. */
export const adminPublishReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ video_url: z.string().min(5).max(600), thumbnail_url: z.string().min(5).max(600).optional(), title: z.string().max(120), caption: z.string().max(600).default("") }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: existing } = await context.supabase.from("public_reels").select("id").eq("video_url", data.video_url).maybeSingle();
    if (existing) {
      const { error } = await context.supabase.from("public_reels").update({ status: "approved", reviewed_at: new Date().toISOString(), ...(data.thumbnail_url ? { thumbnail_url: data.thumbnail_url } : {}) }).eq("id", existing.id);
      return { ok: !error };
    }
    const { error } = await context.supabase.from("public_reels").insert({
      ...data, thumbnail_url: data.thumbnail_url ?? null, business_name: "KnL Technologies", status: "approved", submitted_by: context.userId, reviewed_at: new Date().toISOString(),
    });
    return { ok: !error, error: error?.message ?? null };
  });

/** Admin: approve, reject or remove a reel. */
export const reviewReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), action: z.enum(["approved", "rejected", "delete"]) }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const q = context.supabase.from("public_reels");
    const { error } = data.action === "delete"
      ? await q.delete().eq("id", data.id)
      : await q.update({ status: data.action, reviewed_at: new Date().toISOString() }).eq("id", data.id);
    return { ok: !error };
  });

/** Business user: submit one of their own generated videos for admin approval. */
export const submitReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ content_id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    // RLS on os_content limits this read to the caller's own business.
    const { data: item } = await context.supabase.from("os_content")
      .select("id, partner_id, product, caption, video_url").eq("id", data.content_id).maybeSingle();
    if (!item?.video_url) return { ok: false, error: "Only finished videos can be submitted." };
    const { data: brand } = await context.supabase.from("brand_profiles").select("brand_name").eq("partner_id", item.partner_id).maybeSingle();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prev } = await supabaseAdmin.from("public_reels").select("status").eq("source_content_id", item.id).maybeSingle();
    if (prev) return { ok: true, error: null, status: prev.status };
    const { error } = await supabaseAdmin.from("public_reels").insert({
      partner_id: item.partner_id, submitted_by: context.userId, source_content_id: item.id,
      title: (item.product ?? "").slice(0, 120), caption: (item.caption ?? "").slice(0, 600),
      business_name: (brand?.brand_name as string | null) ?? "", video_url: item.video_url, status: "pending",
    });
    if (error) return { ok: false, error: "Could not submit right now." };
    await supabaseAdmin.rpc("notify_admins", { _title: "New reel to review", _body: item.product ?? "A client video", _link: "/admin/videos" });
    return { ok: true, error: null, status: "pending" };
  });

function findVideoInHtml(html: string, base: string): string | null {
  const pats = [
    /<meta[^>]+property=["']og:video(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::secure_url|:url)?["']/i,
    /<meta[^>]+name=["']twitter:player:stream["'][^>]+content=["']([^"']+)["']/i,
    /<(?:video|source)[^>]+src=["']([^"']+)["']/i,
    /["'](https?:\\?\/\\?\/[^"']+?\.(?:mp4|mov|webm|m4v)(?:\?[^"']*)?)["']/i,
  ];
  for (const p of pats) {
    const m = html.match(p);
    if (m?.[1]) { try { return new URL(m[1].replace(/\\\//g, "/").replace(/&amp;/g, "&"), base).toString(); } catch { /* next */ } }
  }
  return null;
}

/** Admin: fetch a video from a web link, store it, and publish to reels. */
export const adminImportReelFromLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ url: z.string().url().max(2000), title: z.string().max(120).default(""), caption: z.string().max(600).default("") }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const headers = { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1" };
    let res: Response;
    try { res = await fetch(data.url, { headers, redirect: "follow" }); } catch { return { ok: false, error: "Could not open that link." }; }
    if (!res.ok) return { ok: false, error: `That link answered with an error (${res.status}).` };
    let type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("video/")) {
      const html = await res.text();
      const found = findVideoInHtml(html, res.url || data.url);
      if (!found) return { ok: false, error: "No downloadable video was found on that page. Some sites (like Kuaishou or TikTok) hide their videos — download it first, then upload the file." };
      try { res = await fetch(found, { headers, redirect: "follow" }); } catch { return { ok: false, error: "Found a video but could not download it." }; }
      type = res.headers.get("content-type") ?? "";
      if (!res.ok || !(type.startsWith("video/") || type === "application/octet-stream")) return { ok: false, error: "Found a video but the site blocked the download." };
    }
    const size = Number(res.headers.get("content-length") ?? 0);
    if (size > 100 * 1024 * 1024) return { ok: false, error: "That video is over 100MB. Please use a shorter one." };
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 100 * 1024 * 1024) return { ok: false, error: "That video is over 100MB. Please use a shorter one." };
    const ct = type.startsWith("video/") ? type.split(";")[0]! : "video/mp4";
    const ext = ct.includes("webm") ? "webm" : ct.includes("quicktime") ? "mov" : "mp4";
    const path = `link-${crypto.randomUUID()}.${ext}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: upErr } = await supabaseAdmin.storage.from("reels").upload(path, buf, { contentType: ct });
    if (upErr) return { ok: false, error: "Could not save the video. Please try again." };
    const { error } = await context.supabase.from("public_reels").insert({
      video_url: `/api/public/reel-video/${path}`, thumbnail_url: null, title: data.title.trim() || "KnL reel", caption: data.caption.trim(),
      business_name: "KnL Technologies", status: "approved", submitted_by: context.userId, reviewed_at: new Date().toISOString(),
    });
    if (error) { await supabaseAdmin.storage.from("reels").remove([path]); return { ok: false, error: "Saved the video but could not publish it." }; }
    return { ok: true, error: null };
  });
