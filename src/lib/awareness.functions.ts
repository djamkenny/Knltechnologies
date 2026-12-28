import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { marketingPartner } from "@/lib/marketing.functions";
import type { AwarenessSettings } from "@/lib/awareness";

/** Current awareness engine configuration for the marketing account. */
export const getAwarenessEngine = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AwarenessSettings> => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { loadSettings } = await import("@/lib/awareness.server");
    return loadSettings(partnerId);
  });

const settingsSchema = z.object({
  enabled: z.boolean(),
  auto_publish: z.boolean(),
  media_mode: z.enum(["text", "image", "video", "all"]),
  frequency_hours: z.number().min(0.5).max(720),
  platform: z.string().max(30),
  focus: z.enum(["mixed", "mall", "tech"]),
  style: z.string().max(30).default("mixed"),
  notes: z.string().max(1000).default(""),
});

/** Save the engine settings. */
export const saveAwarenessEngine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => settingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("awareness_settings").upsert(
      {
        partner_id: partnerId,
        ...data,
        updated_at: new Date().toISOString(),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
      { onConflict: "partner_id" },
    );
    return { ok: !error, error: error?.message ?? null };
  });

/** Run one cycle now. `publish` overrides the automatic setting. */
export const runAwarenessNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ publish: z.boolean().default(false) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { runAwarenessCycle } = await import("@/lib/awareness.server");
    const result = await runAwarenessCycle({
      partnerId,
      ownerId: context.userId,
      publish: data.publish,
    });
    return {
      ok: result.ok,
      error: result.error,
      detail: result.detail,
      published: result.published,
      id: result.contentId,
    };
  });
