import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { z } from "zod";

export interface WaitlistSignup {
  id: string;
  created_at: string;
  email: string;
  name: string | null;
  company: string | null;
  phone: string | null;
  country: string | null;
  plan_interest: string | null;
  source_tag: string;
  notes: string | null;
}

/** Public waitlist entry — no sign-in required. */
export const createWaitlistSignup = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        email: z.string().email().max(200),
        name: z.string().max(160).nullable().default(null),
        company: z.string().max(160).nullable().default(null),
        phone: z.string().max(60).nullable().default(null),
        country: z.string().max(80).default("Ghana"),
        plan_interest: z
          .enum(["ignite", "engine", "enterprise", "not_sure"])
          .nullable()
          .default("not_sure"),
        notes: z.string().max(500).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("waitlist_signups").insert({
      ...data,
      source_tag: "waitlist",
    });
    if (error) {
      if (error.message.toLowerCase().includes("duplicate key")) {
        return { ok: false, error: "That email is already on the waitlist." };
      }
      return { ok: false, error: "Could not save your entry. Please try again." };
    }
    return { ok: true, error: null };
  });

/** Admin-only view of waitlist signups. */
export const listWaitlist = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WaitlistSignup[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("waitlist_signups")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Could not load waitlist");
    return (data ?? []) as unknown as WaitlistSignup[];
  });
