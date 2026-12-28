import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { z } from "zod";

export interface EngineAccessRecord {
  id: string;
  partner_id: string;
  email: string;
  contact_name: string | null;
  role: string;
  status: string;
  invited_at: string | null;
  activated_at: string | null;
  notes: string | null;
}

export interface IssuedPassword {
  id: string;
  access_id: string | null;
  partner_id: string;
  email: string;
  password: string;
  label: string;
  created_at: string;
}

/** Every engine login KnL has issued, across all partners. */
export const listEngineAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).handler(
  async ({ context }): Promise<EngineAccessRecord[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("engine_access")
      .select("*")
      .order("created_at", { ascending: false });
    return (data ?? []) as unknown as EngineAccessRecord[];
  },
);

function temporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/**
 * Find the account that already owns this email address. Re-issuing a password
 * must land on the original account — never spin up a second one.
 */
async function findAuthUserByEmail(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: any,
  email: string,
): Promise<{ id: string } | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return null;
    const users = (data?.users ?? []) as Array<{ id: string; email?: string | null }>;
    const hit = users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (hit) return { id: hit.id };
    if (users.length < 200) return null;
  }
  return null;
}


/**
 * Create the partner contact's engine login and hand back the one-time
 * password. KnL passes it to the partner; they change it on first sign-in.
 */
export const issueEngineAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        partner_id: z.string().uuid(),
        email: z.string().email().max(200),
        contact_name: z.string().max(160).nullable().default(null),
        role: z.enum(["partner_operator", "partner_viewer"]).default("partner_operator"),
        password: z.string().min(8).max(72).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.trim().toLowerCase();

    // Seats are metered by the partner's plan.
    {
      const { planContextFor, assertWithinLimit, PlanLimitError } = await import(
        "@/lib/entitlements.server"
      );
      const ctx = await planContextFor({
        userId: context.userId,
        partnerId: data.partner_id,
        isAdmin: false,
        isInternal: false,
      });
      const { count } = await supabaseAdmin
        .from("engine_access")
        .select("id", { count: "exact", head: true })
        .eq("partner_id", data.partner_id)
        .neq("status", "revoked");
      try {
        assertWithinLimit(ctx, "seats", Number(count ?? 0), "engine seats");
      } catch (e) {
        if (e instanceof PlanLimitError) return { ok: false, error: e.message, password: null };
        throw e;
      }
    }

    const { data: existing } = await supabaseAdmin
      .from("engine_access")
      .select("id, auth_user_id")
      .eq("partner_id", data.partner_id)
      .eq("email", email)
      .maybeSingle();
    const existingAccess = existing as { id: string; auth_user_id: string | null } | null;

    const password = data.password?.trim() || temporaryPassword();

    // Reuse the account this email already owns, so a re-issued password opens
    // the original workspace instead of starting a fresh, empty account.
    const priorUser =
      existingAccess?.auth_user_id
        ? { id: existingAccess.auth_user_id }
        : await findAuthUserByEmail(supabaseAdmin, email);

    let authUserId: string;
    let label = "issued";

    if (priorUser) {
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(priorUser.id, {
        password,
        email_confirm: true,
      });
      if (updateError) {
        return { ok: false, error: "Could not set the password on the existing account", password: null };
      }
      authUserId = priorUser.id;
      label = "reset";
    } else {
      const { data: created, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          partner_id: data.partner_id,
          contact_name: data.contact_name,
          role: data.role,
        },
      });
      if (authError || !created?.user) {
        return { ok: false, error: "Could not create the engine login", password: null };
      }
      authUserId = created.user.id;
    }

    let accessId = existingAccess?.id ?? null;
    if (existingAccess) {
      await supabaseAdmin
        .from("engine_access")
        .update({
          ...(data.contact_name ? { contact_name: data.contact_name } : {}),
          role: data.role,
          auth_user_id: authUserId,
        })
        .eq("id", existingAccess.id);
    } else {
      const { data: accessRow, error } = await supabaseAdmin
        .from("engine_access")
        .insert({
          partner_id: data.partner_id,
          email,
          contact_name: data.contact_name,
          role: data.role,
          status: "invited",
          auth_user_id: authUserId,
          invited_at: new Date().toISOString(),
        })
        .select("id")
        .maybeSingle();
      if (error) return { ok: false, error: "Could not record the engine login", password: null };
      accessId = (accessRow as { id: string } | null)?.id ?? null;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await supabaseAdmin.from("engine_access_passwords" as any).insert({
      access_id: accessId,
      partner_id: data.partner_id,
      email,
      password,
      label,
      issued_by: context.userId,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);


    return { ok: true, error: null, password };
  });

/** Every password KnL has handed to a partner's contacts, newest first. */
export const listIssuedPasswords = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ partner_id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }): Promise<IssuedPassword[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .from("engine_access_passwords" as any)
      .select("*")
      .eq("partner_id", data.partner_id)
      .order("created_at", { ascending: false });
    return (rows ?? []) as unknown as IssuedPassword[];
  });

/** Set a new password on an existing engine login and keep a record of it. */
export const resetEngineAccessPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        password: z.string().min(8).max(72).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("engine_access")
      .select("id, partner_id, email, auth_user_id")
      .eq("id", data.id)
      .maybeSingle();
    const access = row as
      | { id: string; partner_id: string; email: string; auth_user_id: string | null }
      | null;
    if (!access?.auth_user_id) {
      return { ok: false, error: "That login no longer exists", password: null };
    }

    const password = data.password?.trim() || temporaryPassword();
    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(
      access.auth_user_id,
      { password },
    );
    if (authError) return { ok: false, error: "Could not change the password", password: null };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await supabaseAdmin.from("engine_access_passwords" as any).insert({
      access_id: access.id,
      partner_id: access.partner_id,
      email: access.email,
      password,
      label: "reset",
      issued_by: context.userId,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    return { ok: true, error: null, password };
  });

/** Mark an issued login as active once the partner has signed in. */
export const setEngineAccessStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["pending", "invited", "active", "suspended"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("engine_access")
      .update({
        status: data.status,
        activated_at: data.status === "active" ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    if (error) return { ok: false, error: "Could not update this login" };
    return { ok: true, error: null };
  });

/** Remove an engine login entirely, including the underlying account. */
export const revokeEngineAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("engine_access")
      .select("auth_user_id")
      .eq("id", data.id)
      .maybeSingle();
    const authUserId = (row as { auth_user_id: string | null } | null)?.auth_user_id;
    if (authUserId) await supabaseAdmin.auth.admin.deleteUser(authUserId);
    const { error } = await supabaseAdmin.from("engine_access").delete().eq("id", data.id);
    if (error) return { ok: false, error: "Could not revoke this login" };
    return { ok: true, error: null };
  });
