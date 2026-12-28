import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getCookie, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { reelCommentSchema, guestReelCommentSchema, reelIdSchema, reelLikeSchema } from "@/lib/reel-interaction-rules";

export const getReelEngagement = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const sb = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const h = new Headers(init?.headers);
      if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
      h.set("apikey", key);
      return fetch(input, { ...init, headers: h });
    } },
  });
  const { data, error } = await sb.rpc("reel_engagement_counts");
  if (error) throw new Error("Could not load reel activity.");
  return data ?? [];
});

export const getMyReelLikes = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("reel_likes").select("reel_id").eq("user_id", context.userId);
    if (error) throw new Error("Could not load your likes.");
    return (data ?? []).map(r => r.reel_id);
  });

export const setReelLike = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => reelLikeSchema.parse(i))
  .handler(async ({ data, context }) => {
    const result = data.liked
      ? await context.supabase.from("reel_likes").upsert({ reel_id: data.reel_id, user_id: context.userId }, { onConflict: "reel_id,user_id", ignoreDuplicates: true })
      : await context.supabase.from("reel_likes").delete().eq("reel_id", data.reel_id).eq("user_id", context.userId);
    if (result.error) throw new Error("Could not save your like. Please try again.");
    return { ok: true };
  });

export const getVisitorReelLikes = createServerFn({ method: "POST" })
  .handler(async () => {
    setResponseHeader("Cache-Control", "private, no-store");
    const stored = getCookie("knl-reel-visitor");
    const visitor = stored && z.string().uuid().safeParse(stored).success ? stored : crypto.randomUUID();
    if (visitor !== stored) setCookie("knl-reel-visitor", visitor, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 31536000 });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // The cookie is only an anonymous like identifier, never an account session.
    const { data, error } = await supabaseAdmin.from("reel_guest_likes").select("reel_id").eq("visitor_id", visitor);
    if (error) throw new Error("Could not load your likes.");
    return (data ?? []).map(row => row.reel_id);
  });

export const setVisitorReelLike = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => reelLikeSchema.parse(i))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const visitor = getCookie("knl-reel-visitor");
    if (!visitor || !z.string().uuid().safeParse(visitor).success) throw new Error("Please refresh and try liking again.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("set_guest_reel_like", { _reel: data.reel_id, _visitor: visitor, _liked: data.liked });
    if (error) throw new Error("Could not save your like. Please try again.");
    return { ok: true };
  });

export const addReelComment = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => reelCommentSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { data: profile } = await context.supabase.from("profiles").select("full_name").eq("id", context.userId).maybeSingle();
    const { error } = await context.supabase.from("reel_comments").insert({ ...data, user_id: context.userId, author_name: profile?.full_name?.trim().slice(0, 80) || "KnL member" });
    if (error) throw new Error("Could not post your comment. Please try again.");
    return { ok: true };
  });

export const addGuestReelComment = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => guestReelCommentSchema.parse(i))
  .handler(async ({ data }) => {
    // Public comments are the only privileged write here. No anonymous account
    // or direct anonymous table insert is enabled; the RPC validates approval
    // and atomically enforces a durable per-network spam limit.
    const ip = getRequestHeader("cf-connecting-ip") || getRequestHeader("x-real-ip") || "unknown";
    const salt = process.env["SUPABASE_SECRET_KEY"] || process.env["LOVABLE_API_KEY"] || "reel-comments";
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${ip}`));
    const fingerprint = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("post_guest_reel_comment", {
      _reel: data.reel_id, _name: data.author_name || "Visitor", _body: data.body, _fingerprint: fingerprint,
    });
    if (error) {
      if (error.message.includes("Please wait")) throw new Error("Please wait a few minutes before commenting again.");
      throw new Error("Could not post your comment. Please try again.");
    }
    return { ok: true };
  });

export const listReelComments = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => reelIdSchema.extend({ before: z.string().datetime().optional() }).parse(i))
  .handler(async ({ data }) => {
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const sb = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      } },
    });
    let q = sb.from("reel_comments").select("id, author_name, body, created_at").eq("reel_id", data.reel_id).order("created_at", { ascending: false }).limit(30);
    if (data.before) q = q.lt("created_at", data.before);
    const { data: rows, error } = await q;
    if (error) throw new Error("Could not load comments.");
    return rows ?? [];
  });

export const getCommentPermissions = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => reelIdSchema.parse(i))
  .handler(async ({ data, context }) => {
    const [{ data: own }, { data: admin }] = await Promise.all([
      context.supabase.from("reel_comments").select("id").eq("reel_id", data.reel_id).eq("user_id", context.userId),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    return { own: (own ?? []).map(c => c.id), admin: !!admin };
  });

export const deleteReelComment = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("reel_comments").delete().eq("id", data.id);
    if (error) throw new Error("Could not remove this comment.");
    return { ok: true };
  });
