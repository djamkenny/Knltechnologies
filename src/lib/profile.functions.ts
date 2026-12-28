import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface EngineProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  job_title: string | null;
  partner_id: string | null;
  partner_name: string | null;
  roles: string[];
}

/**
 * Reads the signed-in user's profile, creating it on first sign-in from the
 * account metadata KnL set when the engine login was issued.
 */
export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EngineProfile> => {
    const { supabase, userId, claims } = context;

    const meta = (claims["user_metadata"] ?? {}) as Record<string, unknown>;
    const email = typeof claims["email"] === "string" ? (claims["email"] as string) : null;

    let { data: row } = await supabase
      .from("profiles")
      .select("id, email, full_name, job_title, partner_id")
      .eq("id", userId)
      .maybeSingle();

    if (!row) {
      const partnerId = typeof meta["partner_id"] === "string" ? (meta["partner_id"] as string) : null;
      const fullName =
        (typeof meta["contact_name"] === "string" && (meta["contact_name"] as string)) ||
        (typeof meta["full_name"] === "string" && (meta["full_name"] as string)) ||
        (typeof meta["name"] === "string" && (meta["name"] as string)) ||
        null;

      const { data: created } = await supabase
        .from("profiles")
        .insert({ id: userId, email, full_name: fullName, partner_id: partnerId })
        .select("id, email, full_name, job_title, partner_id")
        .maybeSingle();
      row = created ?? {
        id: userId,
        email,
        full_name: fullName,
        job_title: null,
        partner_id: partnerId,
      };
    }

    let partnerName: string | null = null;
    if (row.partner_id) {
      const { data: partner } = await supabase
        .from("partners")
        .select("name")
        .eq("id", row.partner_id)
        .maybeSingle();
      partnerName = partner?.name ?? null;
    }

    const { data: roleRows } = await supabase.from("user_roles").select("role").eq("user_id", userId);

    return {
      ...row,
      partner_name: partnerName,
      roles: (roleRows ?? []).map((r) => r.role as string),
    };
  });

/** Lets the signed-in user correct their own name / job title. */
export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        full_name: z.string().max(160).nullable().default(null),
        job_title: z.string().max(160).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ full_name: data.full_name, job_title: data.job_title })
      .eq("id", context.userId);
    if (error) return { ok: false, error: "Could not save your profile" };
    return { ok: true, error: null };
  });
