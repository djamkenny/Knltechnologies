import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** The agency owner turns system and AI auto-screening on or off; AI needs the paid add-on. */
export const setAutoScreening = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ system: z.boolean().optional(), ai: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await (await import("./hr-operations.server")).operationsScope(context.userId, "candidates");
    if (!s.owner) throw new Error("Only the agency owner can change automatic screening.");
    if (data.ai) { const { agencyAddons } = await import("./hr-addons.server"); if (!(await agencyAddons(s.partnerId)).ai_screening) throw new Error("AI screening is a paid add-on. Activate it under Add-ons first."); }
    const patch = { ...(data.system === undefined ? {} : { auto_screen_system: data.system }), ...(data.ai === undefined ? {} : { auto_screen_ai: data.ai }) };
    if (!Object.keys(patch).length) return { ok: true };
    const r = await s.db.from("hr_agencies").update(patch).eq("partner_id", s.partnerId);
    if (r.error) throw new Error("Could not save the screening setting.");
    return { ok: true };
  });

/** Called by the application form right after it is sent; returns nothing about the applicant or the score. */
export const autoScreenApplication = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ response: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await (await import("./hr-shortlist.server")).autoScreenResponse(data.response);
    return { ok: true };
  });
