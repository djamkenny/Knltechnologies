import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { StoreAutomationView } from "@/lib/store-automation";

type Ctx = { supabase: { rpc: (...a: never[]) => unknown }; userId: string };

async function isAdmin(context: Ctx) {
  const { data } = (await (context.supabase.rpc as unknown as (n: string, a: object) => Promise<{ data: boolean | null }>)(
    "has_role", { _user_id: context.userId, _role: "admin" },
  ));
  return !!data;
}

/** Owner may manage their own store; admins may manage any. */
async function canManage(context: Ctx, storefrontId: string) {
  if (await isAdmin(context)) return { ok: true, admin: true };
  const { assertUserModule } = await import("./business-modules.server");
  await assertUserModule(context.supabase as never, context.userId, "store");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("storefronts").select("user_id").eq("id", storefrontId).maybeSingle();
  return { ok: data?.user_id === context.userId, admin: false };
}

const kindSchema = z.enum(["text", "image", "video"]);

export const getMyStoreAutomation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StoreAutomationView | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "store");
    const { data } = await supabaseAdmin.from("storefronts").select("id").eq("user_id", context.userId).maybeSingle();
    if (!data) return null;
    const { loadStoreAutomationView } = await import("@/lib/store-automation.server");
    const view = await loadStoreAutomationView(data.id);
    if (!view) return null;
    const allowed = new Set(view.channels.map((channel) => channel.id));
    return { ...view, settings: { ...view.settings, post_channel_ids: (view.settings.post_channel_ids ?? []).filter((id) => allowed.has(id)) } };
  });

export const listStoreAutomations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StoreAutomationView[]> => {
    if (!(await isAdmin(context as unknown as Ctx))) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("storefronts").select("id").order("display_name");
    const { loadStoreAutomationView } = await import("@/lib/store-automation.server");
    const views = await Promise.all((data ?? []).map((s) => loadStoreAutomationView(s.id)));
    return views.filter((v): v is StoreAutomationView => !!v);
  });

const n = (max: number) => z.number().int().min(0).max(max);
const settingsSchema = z.object({
  storefront_id: z.string().uuid(),
  text_enabled: z.boolean(), image_enabled: z.boolean(), video_enabled: z.boolean(),
  text_limit: n(1000), image_limit: n(1000), video_limit: n(1000),
  text_hours: z.number().int().min(1).max(720), image_hours: z.number().int().min(1).max(720), video_hours: z.number().int().min(1).max(720),
  style: z.string().max(300), colors: z.string().max(200), notes: z.string().max(1000),
  image_brief_enabled: z.boolean(),
  image_scene_enabled: z.boolean(), image_people_enabled: z.boolean(), image_headline_enabled: z.boolean(),
  image_offer_enabled: z.boolean(), image_cta_enabled: z.boolean(), image_custom_prompt_enabled: z.boolean(),
  image_scene: z.string().max(800),
  image_people: z.enum(["product_only", "model_holding", "model_using", "staff", "custom"]),
  image_headline: z.string().max(120), image_offer: z.string().max(160), image_cta: z.string().max(80),
  image_custom_prompt: z.string().max(2000),
  ref_start: z.string().max(1000), ref_middle: z.string().max(1000), ref_end: z.string().max(1000),
  // Admin-only fields; ignored for owners.
  text_cap: n(1000).optional(), image_cap: n(1000).optional(), video_cap: n(1000).optional(),
  admin_paused: z.boolean().optional(),
  auto_post: z.boolean().optional(),
  post_channel_ids: z.array(z.string().uuid()).max(50).optional(),
});

export const saveStoreAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => settingsSchema.parse(d))
  .handler(async ({ data, context }) => {
    const access = await canManage(context as unknown as Ctx, data.storefront_id);
    if (!access.ok) return { ok: false, error: "You can only manage your own store." };
    const { ensureStoreAutomation, storeChannels } = await import("@/lib/store-automation.server");
    const channels = await storeChannels(data.storefront_id);
    const allowed = new Set(channels.map((channel) => channel.id));
    if (data.post_channel_ids?.some((id) => !allowed.has(id))) {
      return { ok: false, error: "Select only social pages connected to this store's account." };
    }
    const current = await ensureStoreAutomation(data.storefront_id);
    const caps = {
      text_cap: access.admin ? data.text_cap ?? current.text_cap : current.text_cap,
      image_cap: access.admin ? data.image_cap ?? current.image_cap : current.image_cap,
      video_cap: access.admin ? data.video_cap ?? current.video_cap : current.video_cap,
    };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("store_automation").update({
      text_enabled: data.text_enabled, image_enabled: data.image_enabled, video_enabled: data.video_enabled,
      text_limit: Math.min(data.text_limit, caps.text_cap),
      image_limit: Math.min(data.image_limit, caps.image_cap),
      video_limit: Math.min(data.video_limit, caps.video_cap),
      text_hours: data.text_hours, image_hours: data.image_hours, video_hours: data.video_hours,
      style: data.style, colors: data.colors, notes: data.notes,
      image_brief_enabled: data.image_brief_enabled,
      image_scene_enabled: data.image_scene_enabled, image_people_enabled: data.image_people_enabled,
      image_headline_enabled: data.image_headline_enabled, image_offer_enabled: data.image_offer_enabled,
      image_cta_enabled: data.image_cta_enabled, image_custom_prompt_enabled: data.image_custom_prompt_enabled,
      image_scene: data.image_scene, image_people: data.image_people,
      image_headline: data.image_headline, image_offer: data.image_offer, image_cta: data.image_cta,
      image_custom_prompt: data.image_custom_prompt,
      ref_start: data.ref_start, ref_middle: data.ref_middle, ref_end: data.ref_end,
      ...caps,
      ...(data.auto_post !== undefined ? { auto_post: data.auto_post } : {}),
      post_channel_ids: (data.post_channel_ids ?? current.post_channel_ids ?? []).filter((id) => allowed.has(id)),
      ...(access.admin && data.admin_paused !== undefined ? { admin_paused: data.admin_paused } : {}),
    }).eq("storefront_id", data.storefront_id);
    return error ? { ok: false, error: error.message } : { ok: true };
  });

export const runStoreAutomationNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ storefront_id: z.string().uuid(), kind: kindSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await canManage(context as unknown as Ctx, data.storefront_id);
    if (!access.ok) return { ok: false, detail: "You can only manage your own store." };
    const { runStoreAutomation } = await import("@/lib/store-automation.server");
    return runStoreAutomation(data.storefront_id, { force: data.kind });
  });

export const repostStoreAutomationOutput = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ output_id: z.string().uuid(), storefront_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await canManage(context as unknown as Ctx, data.storefront_id);
    if (!access.ok) return { ok: false, detail: "You can only manage your own store." };
    const { repostStoreOutput } = await import("@/lib/store-automation.server");
    return repostStoreOutput(data.output_id, data.storefront_id);
  });

export const postMyListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ storefront_id: z.string().uuid(), listing_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await canManage(context as unknown as Ctx, data.storefront_id);
    if (!access.ok) return { ok: false, detail: "You can only post your own listings." };
    const { postListingToPages } = await import("@/lib/store-automation.server");
    return postListingToPages(data.storefront_id, data.listing_id);
  });
