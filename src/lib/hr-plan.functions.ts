import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const payHrPlan = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = await import("@/lib/hr-plan.server");
    const me = await s.planScope(context.userId);
    if (!me.owner) throw new Error("Only the agency owner can pay the monthly plan.");
    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : "";
    if (!email) throw new Error("Your account needs an email address to pay.");
    const { getRequest } = await import("@tanstack/react-start/server");
    return { url: await s.startPlanCheckout(me.partnerId, context.userId, email, `${new URL(getRequest().url).origin}/hr`) };
  });

export const verifyHrPlan = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reference: z.string().max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await import("@/lib/hr-plan.server");
    const me = await s.planScope(context.userId);
    return { paid: await s.verifyPlanPayment(me.partnerId, data.reference) };
  });
