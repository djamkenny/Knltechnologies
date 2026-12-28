import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getHrAddons = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const s = await import("@/lib/hr-addons.server");
  const me = await s.hrScope(context.userId);
  return { owner: me.owner, active: await s.agencyAddons(me.partnerId) };
});

export const buyHrAddon = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ addon: z.enum(["marketing", "reports", "messaging", "payroll", "ai_screening"]), callback_url: z.string().url().max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await import("@/lib/hr-addons.server");
    const me = await s.hrScope(context.userId);
    if (!me.owner) throw new Error("Only the agency owner can buy add-ons.");
    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : "";
    if (!email) throw new Error("Your account needs an email address to pay.");
    const { getRequest } = await import("@tanstack/react-start/server");
    const origin = new URL(getRequest().url).origin;
    const cb = new URL(data.callback_url); const callback = cb.origin === origin ? cb.toString() : `${origin}/hr?v=addons`;
    return { url: await s.startAddonCheckout(me.partnerId, context.userId, data.addon, email, callback) };
  });

export const verifyHrAddon = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reference: z.string().max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await import("@/lib/hr-addons.server");
    const me = await s.hrScope(context.userId);
    return { paid: await s.verifyAddon(me.partnerId, data.reference) };
  });
