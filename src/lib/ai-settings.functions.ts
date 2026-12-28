import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

const PROVIDERS = ["openai", "gemini", "anthropic"] as const;

export interface AiSettingsView {
  mode: "lovable" | "own" | "own_fallback";
  text_provider: (typeof PROVIDERS)[number];
  text_model: string;
  image_provider: "none" | "openai" | "gemini";
  keys: Record<string, string | null>; // provider -> updated_at
}

export const getAiSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AiSettingsView> => {
    await requireAdminScope(context.supabase, context.userId);
    const { loadAiSettings } = await import("@/lib/ai-routing.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const s = await loadAiSettings();
    const { data } = await supabaseAdmin.from("ai_business_keys" as never).select("provider, updated_at");
    const keys: Record<string, string | null> = { openai: null, gemini: null, anthropic: null };
    for (const r of (data ?? []) as { provider: string; updated_at: string }[]) keys[r.provider] = r.updated_at;
    return { mode: s.mode, text_provider: s.textProvider, text_model: s.textModel, image_provider: s.imageProvider, keys };
  });

export const saveAiSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      mode: z.enum(["lovable", "own", "own_fallback"]),
      text_provider: z.enum(PROVIDERS),
      text_model: z.string().trim().max(100),
      image_provider: z.enum(["none", "openai", "gemini"]),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("ai_business_settings" as never)
      .upsert({ id: 1, ...data, updated_at: new Date().toISOString() } as never);
    if (error) throw new Error("Could not save settings.");
    return { ok: true };
  });

export const saveAiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ provider: z.enum(PROVIDERS), key: z.string().trim().min(10).max(500) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { testAiKey } = await import("@/lib/ai-routing.server");
    const err = await testAiKey(data.provider, data.key);
    if (err) return { ok: false, error: err };
    const { encryptKey } = await import("@/lib/studio-providers.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("ai_business_keys" as never)
      .upsert({ provider: data.provider, ciphertext: await encryptKey(data.key), updated_at: new Date().toISOString() } as never);
    if (error) return { ok: false, error: "Could not save the key." };
    return { ok: true, error: null };
  });

export const testSavedAiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ provider: z.enum(PROVIDERS) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { loadAiKey, testAiKey } = await import("@/lib/ai-routing.server");
    const key = await loadAiKey(data.provider);
    if (!key) return { ok: false, error: "No key saved." };
    const err = await testAiKey(data.provider, key);
    return { ok: !err, error: err };
  });

export const removeAiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ provider: z.enum(PROVIDERS) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("ai_business_keys" as never).delete().eq("provider", data.provider);
    return { ok: true };
  });
