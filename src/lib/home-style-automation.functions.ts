import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { marketingPartner } from "@/lib/marketing.functions";

async function assertAdmin(context: { supabase: unknown; userId: string }) {
  await marketingPartner(context.supabase, context.userId);
}

export const getHomeStyleAutomation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { loadHomeStyleDashboard } = await import("@/lib/home-style-automation.server");
    return loadHomeStyleDashboard();
  });

const settingsSchema = z.object({
  enabled: z.boolean(), frequency_hours: z.number().min(1).max(720), platform: z.string().max(30),
  style: z.enum(["promotional", "lifestyle", "benefit", "educational", "gift"]),
  generate_flyer: z.boolean(), notes: z.string().max(1500),
});

export const saveHomeStyleAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => settingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const update = data.enabled
      ? { ...data, partner_id: partnerId, paused_reason: null }
      : { ...data, partner_id: partnerId };
    const { error } = await supabaseAdmin.from("home_style_automation_settings").update(update).eq("id", true);
    return { ok: !error, error: error?.message ?? null };
  });

export const runHomeStyleAutomationNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { runHomeStyleAutomation } = await import("@/lib/home-style-automation.server");
    return runHomeStyleAutomation({ force: true });
  });

const itemSchema = z.object({ id: z.string().uuid() });

export const retryHomeStyleAutomationItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => itemSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("home_style_automation_queue").update({ status: "waiting", last_error: null, started_at: null, completed_at: null }).eq("id", data.id);
    await supabaseAdmin.from("home_style_automation_settings").update({ paused_reason: null, last_error: null }).eq("id", true);
    return { ok: !error, error: error?.message ?? null };
  });

export const skipHomeStyleAutomationItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => itemSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("home_style_automation_queue").update({ status: "skipped", completed_at: new Date().toISOString(), last_error: null }).eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

export const resetHomeStyleAutomationCycle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("home_style_automation_settings").select("cycle").eq("id", true).maybeSingle();
    const { error } = await supabaseAdmin.from("home_style_automation_settings").update({ cycle: Number(data?.cycle ?? 1) + 1, last_run_at: null, last_status: "New catalogue cycle ready.", last_error: null, paused_reason: null }).eq("id", true);
    if (!error) {
      const { syncHomeStyleQueue } = await import("@/lib/home-style-automation.server");
      await syncHomeStyleQueue();
    }
    return { ok: !error, error: error?.message ?? null };
  });