import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

export const STAGES = [
  { id: "onboarding", label: "Onboarding & audit" },
  { id: "strategy", label: "Strategy & blueprint" },
  { id: "setup", label: "Setup & infrastructure" },
  { id: "execution", label: "Execution" },
  { id: "scaling", label: "Report & scale" },
] as const;
export const TASK_STATUSES = ["backlog", "in_progress", "internal_review", "client_approval", "done"] as const;
export const CATEGORIES = ["content", "ads", "storefront", "whatsapp_crm", "setup", "reporting"] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export const TEAM_ROLES = ["account_lead", "content", "media_buyer", "store", "developer", "designer"] as const;

const pid = z.object({ partner_id: z.string().uuid() });

export const getClientProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => pid.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const sb = context.supabase;
    const [p, t, team] = await Promise.all([
      sb.from("client_projects").select("*").eq("partner_id", data.partner_id).maybeSingle(),
      sb.from("client_project_tasks").select("*").eq("partner_id", data.partner_id).order("due_date", { ascending: true, nullsFirst: false }).order("created_at"),
      sb.from("client_team").select("*").eq("partner_id", data.partner_id).order("created_at"),
    ]);
    return {
      brief: p.data ?? { partner_id: data.partner_id, stage: "onboarding", goals: "", audience: "", kpis: "", assets_link: "", notes: "" },
      tasks: t.data ?? [],
      team: team.data ?? [],
    };
  });

export const saveClientBrief = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => pid.extend({
    stage: z.enum(STAGES.map((s) => s.id) as [string, ...string[]]),
    goals: z.string().max(4000), audience: z.string().max(4000), kpis: z.string().max(4000),
    assets_link: z.string().max(1000), notes: z.string().max(8000),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { error } = await context.supabase.from("client_projects").upsert({ ...data, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const taskInput = z.object({
  title: z.string().trim().min(1).max(300),
  category: z.enum(CATEGORIES), status: z.enum(TASK_STATUSES), priority: z.enum(PRIORITIES),
  assignee: z.string().max(200).nullable(), due_date: z.string().nullable(), notes: z.string().max(4000).nullable(),
});

export const addClientTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => pid.merge(taskInput).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { error } = await context.supabase.from("client_project_tasks").insert({ ...data, due_date: data.due_date || null });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateClientTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).merge(taskInput.partial()).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { id, ...rest } = data;
    const patch = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as Record<string, string | null>;
    const { error } = await context.supabase.from("client_project_tasks").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteClientTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { error } = await context.supabase.from("client_project_tasks").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin: register a team member on their own (no client yet). */
export const registerTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ name: z.string().trim().min(1).max(200), email: z.string().trim().max(200), role: z.enum(TEAM_ROLES), password: z.string().max(200).default("") }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const email = data.email.toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email.");
    if (email) {
      const { data: ex } = await context.supabase.from("client_team").select("id").ilike("email", email).limit(1);
      if (ex && ex.length) throw new Error("Someone with this email is already on the team.");
    }
    let userId: string | null = null;
    if (data.password) {
      if (!email) throw new Error("An email is needed to create a login.");
      userId = await createLogin(email, data.password, data.name);
    }
    const { error } = await context.supabase.from("client_team").insert({ name: data.name, email: email || null, role: data.role, partner_id: null, user_id: userId, joined_at: userId ? new Date().toISOString() : null });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

async function createLogin(email: string, password: string, name: string) {
  if (password.length < 8) throw new Error("Password must be at least 8 characters.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw new Error(/already/i.test(error.message) ? "This email already has a login. Use Set password on the team list instead." : error.message);
  return data.user.id;
}

/** Admin: set (or reset) a team member's login password. Creates the login if they have none. */
export const setTeamMemberPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), password: z.string().min(8).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { data: m } = await context.supabase.from("client_team").select("name, email, user_id").eq("id", data.id).maybeSingle();
    if (!m) throw new Error("Team member not found.");
    const email = (m.email ?? "").toLowerCase();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let uid = m.user_id;
    if (!uid && email) {
      const { data: prof } = await supabaseAdmin.from("profiles").select("id").ilike("email", email).maybeSingle();
      uid = (prof as { id?: string } | null)?.id ?? null;
    }
    if (uid) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(uid, { password: data.password });
      if (error) throw new Error(error.message);
    } else {
      if (!email) throw new Error("Add an email for this team member first.");
      uid = await createLogin(email, data.password, m.name);
    }
    const sameEmail = email ? context.supabase.from("client_team").update({ user_id: uid }).ilike("email", email) : context.supabase.from("client_team").update({ user_id: uid }).eq("id", data.id);
    await sameEmail;
    return { ok: true };
  });

export const addTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => pid.extend({ name: z.string().trim().min(1).max(200), email: z.string().max(200).nullable(), role: z.enum(TEAM_ROLES) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { error } = await context.supabase.from("client_team").insert({ ...data, email: data.email || null });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin: give a team member a ready-made assignment on their client account. */
export const assignWork = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    member_id: z.string().uuid(),
    partner_id: z.string().uuid(),
    preset_id: z.string().min(1).max(60),
    custom: z.string().max(4000),
    due_date: z.string().nullable(),
    priority: z.enum(PRIORITIES),
    login_username: z.string().trim().max(200).optional(),
    login_password: z.string().max(500).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { encryptKey } = await import("@/lib/studio-providers.server");
    const loginSecret = data.login_password ? await encryptKey(data.login_password) : null;
    const { ASSIGNMENT_PRESETS, buildInstructions } = await import("@/lib/assignment-presets");
    const preset = ASSIGNMENT_PRESETS.find((p) => p.id === data.preset_id);
    if (!preset) throw new Error("Choose an assignment type.");
    const sb = context.supabase;
    const { data: m } = await sb.from("client_team").select("name, email, role, user_id").eq("id", data.member_id).maybeSingle();
    if (!m) throw new Error("Team member not found.");
    // Same person = same email (or same name when no email). Link them to this client if not yet.
    const { data: rows } = await sb.from("client_team").select("id, partner_id, name, email");
    const mine = (rows ?? []).filter((r) => (m.email ? r.email?.toLowerCase() === m.email.toLowerCase() : r.name === m.name));
    if (!mine.some((r) => r.partner_id === data.partner_id)) {
      const free = mine.find((r) => !r.partner_id);
      const { error: le } = free
        ? await sb.from("client_team").update({ partner_id: data.partner_id }).eq("id", free.id)
        : await sb.from("client_team").insert({ partner_id: data.partner_id, name: m.name, email: m.email, role: m.role, user_id: m.user_id });
      if (le) throw new Error(le.message);
    }
    const { error } = await sb.from("client_project_tasks").insert({
      partner_id: data.partner_id, title: preset.label, category: preset.category, status: "backlog",
      priority: data.priority, assignee: m.name, due_date: data.due_date || null,
      notes: buildInstructions(preset, data.custom),
      login_username: data.login_username || null, login_secret: loginSecret,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin: remove a person from the whole team (every client link). */
export const deleteTeamPerson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const sb = context.supabase;
    const { data: m } = await sb.from("client_team").select("name, email").eq("id", data.id).maybeSingle();
    if (!m) throw new Error("Team member not found.");
    const q = sb.from("client_team").delete();
    const { error } = m.email ? await q.ilike("email", m.email) : await q.eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { error } = await context.supabase.from("client_team").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
