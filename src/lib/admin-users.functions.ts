import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

export interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  source: "self" | "admin";
  method: string;
  confirmed: boolean;
  created_at: string;
  last_sign_in: string | null;
  partner_id: string | null;
  partner_name: string | null;
  partner_slug: string | null;
  internal: boolean;
  areas: string[];
  roles: string[];
}

/** Every login: self sign-ups and accounts issued from the dashboard, in one list. */
export const listAllUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminUserRow[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");

    const users: { id: string; email?: string; created_at: string; last_sign_in_at?: string | null; email_confirmed_at?: string | null; app_metadata?: { provider?: string; providers?: string[] }; user_metadata?: Record<string, unknown> }[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error("Could not load users.");
      users.push(...(data.users as never[]));
      if (data.users.length < 1000) break;
    }

    const [profiles, partners, roles, access, studio, workers] = await Promise.all([
      sb.from("profiles").select("id, full_name, partner_id"),
      sb.from("partners").select("id, name, slug, is_internal"),
      sb.from("user_roles").select("user_id, role"),
      sb.from("engine_access").select("auth_user_id, email"),
      sb.from("studio_members").select("user_id, status"),
      sb.from("client_team").select("user_id").not("user_id", "is", null),
    ]);
    const prof = new Map((profiles.data ?? []).map((p) => [p.id, p]));
    const part = new Map((partners.data ?? []).map((p) => [p.id, p]));
    const issuedIds = new Set((access.data ?? []).map((a) => a.auth_user_id).filter(Boolean));
    const issuedEmails = new Set((access.data ?? []).map((a) => (a.email ?? "").toLowerCase()).filter(Boolean));
    const studioIds = new Set((studio.data ?? []).filter((s) => s.status !== "removed").map((s) => s.user_id));
    const roleMap = new Map<string, string[]>();
    for (const r of roles.data ?? []) roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]);

    // Team workers are staff, not users — they live on Admin → Team.
    const workerIds = new Set((workers.data ?? []).map((w) => w.user_id));
    return users
      .filter((u) => !workerIds.has(u.id) || (roleMap.get(u.id) ?? []).includes("admin"))
      .map((u) => {
        const p = prof.get(u.id);
        const pt = p?.partner_id ? part.get(p.partner_id) : undefined;
        const email = (u.email ?? "").toLowerCase();
        const r = roleMap.get(u.id) ?? [];
        const areas: string[] = [];
        if (r.includes("admin")) areas.push("Admin");
        if (pt?.is_internal) areas.push("KnL Technologies");
        else if (pt) areas.push("Business OS");
        if (studioIds.has(u.id)) areas.push("KnL Studio");
        if (!areas.length) areas.push("Not linked");
        const meta = u.user_metadata ?? {};
        return {
          id: u.id,
          email: u.email ?? "",
          name: p?.full_name || String(meta["full_name"] ?? meta["name"] ?? ""),
          source: issuedIds.has(u.id) || issuedEmails.has(email) ? "admin" : "self",
          method: (u.app_metadata?.providers ?? [u.app_metadata?.provider ?? "email"]).join(", "),
          confirmed: !!u.email_confirmed_at,
          created_at: u.created_at,
          last_sign_in: u.last_sign_in_at ?? null,
          partner_id: pt?.id ?? null,
          partner_name: pt?.name ?? null,
          partner_slug: pt?.slug ?? null,
          internal: !!pt?.is_internal,
          areas,
          roles: r,
        } satisfies AdminUserRow;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  });
