import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeDirection, type CreativeDirection } from "@/lib/creative";

export const getCreativeDirection = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CreativeDirection> => {
    const { requireAdminScope } = await import("@/lib/account-scope.server");
    await requireAdminScope(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("creative_direction" as never)
      .select("direction")
      .eq("id", true)
      .maybeSingle();
    return normalizeDirection((data as { direction?: unknown } | null)?.direction);
  });

const s = (max = 600) => z.string().max(max).default("");

const schema = z.object({
  engines: z.record(z.string(), z.boolean()),
  colors: z.object({ primary: s(20), accent: s(20), background: s(20) }),
  wordmark: s(40),
  font: s(120),
  layout: s(30),
  visual_style: s(),
  mood: s(200),
  lighting: s(200),
  composition: s(),
  must_include: s(),
  never_include: s(),
  text_rules: s(),
  cta: s(80),
  price_badge: s(200),
  refs: z.object({ start: s(), middle: s(), end: s() }),
  prompt: z.object({
    subject: s(),
    scene: s(),
    action: s(),
    camera: s(200),
    ending: s(300),
    audio: s(300),
    extra: s(1500),
  }),
  seo: z.object({
    primary_keyword: s(120),
    secondary_keywords: s(400),
    location: s(120),
    brand_tags: s(300),
  }),
});

export const saveCreativeDirection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => schema.parse(input))
  .handler(async ({ data, context }) => {
    const { requireAdminScope } = await import("@/lib/account-scope.server");
    await requireAdminScope(context.supabase, context.userId);
    const direction = normalizeDirection(data);
    const { error } = await context.supabase
      .from("creative_direction" as never)
      .upsert({ id: true, direction } as never);
    return { ok: !error, error: error?.message ?? null };
  });
