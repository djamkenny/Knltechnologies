import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { approvedTaskHistory } from "@/lib/team-task-history";

const SITE = "https://knlmall.knltechnologies.com";
/** Statuses a team member may set themselves; client approval and sign-off stay with admins. */
export const WORKER_STATUSES = ["backlog", "in_progress", "internal_review"] as const;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Admin: email an invitation to a team member. */
export const inviteTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { data: m, error } = await context.supabase
      .from("client_team").select("id, name, email, role, partner_id").eq("id", data.id).maybeSingle();
    if (error || !m) throw new Error("Team member not found.");
    const email = (m.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Add a valid email for this team member first.");
    const { data: p } = m.partner_id ? await context.supabase.from("partners").select("name").eq("id", m.partner_id).maybeSingle() : { data: { name: "KnL" } };
    const { sendTemplateEmail } = await import("./email-templates/send-email");
    const res = await sendTemplateEmail("team-invite", email, {
      templateData: { name: m.name, role: m.role.replace(/_/g, " "), clientName: p?.name ?? "a client", joinUrl: `${SITE}/team-login` },
      idempotencyKey: `team-invite-${m.id}-${new Date().toISOString().slice(0, 16)}`,
    });
    if (!res.sent) throw new Error("This address has turned off emails from KnL, so the invite was not sent.");
    await context.supabase.from("client_team").update({ email, invited_at: new Date().toISOString() }).eq("id", m.id);
    return { ok: true };
  });

type Membership = { id: string; name: string; role: string; partner_id: string | null; user_id: string | null; joined_at: string | null };

async function myMemberships(userId: string, email: string | undefined) {
  const sb = await admin();
  const filters = [`user_id.eq.${userId}`];
  if (email) filters.push(`email.ilike.${email.replace(/[,()%*]/g, "")}`);
  const { data } = await sb.from("client_team").select("id, name, role, partner_id, user_id, joined_at").or(filters.join(","));
  const rows = ((data ?? []) as Membership[]).filter((r) => !r.user_id || r.user_id === userId);
  const now = new Date().toISOString();
  for (const r of rows) {
    await sb.from("client_team").update({ user_id: userId, joined_at: r.joined_at ?? now, last_seen_at: now }).eq("id", r.id);
  }
  return { sb, rows };
}

/** Team member: only their assigned work, with just the client's name. */
export const getMyTeamWork = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = (context.claims as { email?: string }).email?.toLowerCase();
    const { sb, rows } = await myMemberships(context.userId, email);
    if (rows.length === 0) return { member: false as const, name: "", tasks: [] };
    const partnerIds = [...new Set(rows.map((r) => r.partner_id).filter((x): x is string => !!x))];
    const [{ data: partners }, { data: tasks }] = await Promise.all([
      sb.from("partners").select("id, name").in("id", partnerIds),
      sb.from("client_project_tasks").select("id, partner_id, title, category, status, priority, due_date, notes, review_note, assignee, updated_at, login_username, login_secret").in("partner_id", partnerIds),
    ]);
    const names = new Map((partners ?? []).map((p) => [p.id, p.name]));
    const mine = (tasks ?? [])
      .filter((t) => rows.some((r) => r.partner_id === t.partner_id && r.name === t.assignee))
      .map(({ assignee: _a, partner_id, login_secret, ...t }) => ({ ...t, has_login: !!(login_secret || t.login_username), client: names.get(partner_id) ?? "Client", role: rows.find((r) => r.partner_id === partner_id)?.role ?? "" }));
    return { member: true as const, name: rows[0]?.name ?? "", tasks: mine };
  });

/** Team member: reveal the client login saved on a task assigned to them. */
export const revealTaskLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const email = (context.claims as { email?: string }).email?.toLowerCase();
    const { sb, rows } = await myMemberships(context.userId, email);
    const { data: task } = await sb.from("client_project_tasks").select("partner_id, assignee, login_username, login_secret").eq("id", data.id).maybeSingle();
    if (!task || !rows.some((r) => r.partner_id === task.partner_id && r.name === task.assignee)) throw new Error("This task is not assigned to you.");
    const { decryptKey } = await import("@/lib/studio-providers.server");
    return { username: task.login_username ?? "", password: task.login_secret ? await decryptKey(task.login_secret) : "" };
  });

/** Team member: move their own task forward and leave an update note. */
export const updateMyTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    status: z.enum(WORKER_STATUSES).optional(),
    note: z.string().trim().max(1000).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const email = (context.claims as { email?: string }).email?.toLowerCase();
    const { sb, rows } = await myMemberships(context.userId, email);
    const { data: task } = await sb.from("client_project_tasks").select("id, partner_id, assignee, status, title").eq("id", data.id).maybeSingle();
    const me = task && rows.find((r) => r.partner_id === task.partner_id && r.name === task.assignee);
    if (!task || !me) throw new Error("This task is not assigned to you.");
    if (data.status && data.status !== task.status) {
      if (task.status === "done" || task.status === "client_approval") throw new Error("This task is with the admin for sign-off.");
      await sb.from("client_project_tasks").update({ status: data.status, updated_at: new Date().toISOString() }).eq("id", task.id);
      await sb.from("team_task_activity").insert({ partner_id: task.partner_id, task_id: task.id, actor_name: me.name, action: "status", detail: `${task.title}: ${task.status.replace(/_/g, " ")} → ${data.status.replace(/_/g, " ")}` });
    }
    if (data.note) {
      await sb.from("team_task_activity").insert({ partner_id: task.partner_id, task_id: task.id, actor_name: me.name, action: "note", detail: `${task.title}: ${data.note}` });
    }
    return { ok: true };
  });

/** Team member heartbeat so admins can see who is online. */
export const teamPing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await admin();
    await sb.from("client_team").update({ last_seen_at: new Date().toISOString() }).eq("user_id", context.userId);
    return { ok: true };
  });

/** Admin: everyone on the team, their workload and the live activity feed. */
export const getTeamOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const sb = context.supabase;
    const [{ data: team }, { data: tasks }, { data: activity }, { data: partners }] = await Promise.all([
      sb.from("client_team").select("id, name, email, role, partner_id, user_id, invited_at, joined_at, last_seen_at").order("name"),
      sb.from("client_project_tasks").select("id, partner_id, title, status, assignee, due_date, updated_at, notes, review_note"),
      sb.from("team_task_activity").select("*").order("created_at", { ascending: false }).limit(60),
      sb.from("partners").select("id, name, slug").order("name"),
    ]);
    const pmap = new Map((partners ?? []).map((p) => [p.id, p]));
    return {
      team: (team ?? []).map((m) => {
        const mine = (tasks ?? []).filter((t) => t.partner_id === m.partner_id && t.assignee === m.name);
        const current = mine.filter((t) => t.status === "in_progress").sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
        return {
          ...m,
          client: m.partner_id ? pmap.get(m.partner_id)?.name ?? "Client" : "No client yet",
          slug: m.partner_id ? pmap.get(m.partner_id)?.slug ?? "" : "",
          open: mine.filter((t) => t.status !== "done").length,
          done: mine.filter((t) => t.status === "done").length,
          current: current?.title ?? null,
        };
      }),
      activity: (activity ?? []).map((a) => ({ ...a, client: pmap.get(a.partner_id)?.name ?? "" })),
      clients: (partners ?? []).map((p) => ({ id: p.id, name: p.name })),
      approvedTasks: approvedTaskHistory(tasks ?? []).map((t) => ({ ...t, client: pmap.get(t.partner_id)?.name ?? "Client" })),
      tasks: (tasks ?? []).filter((t) => t.assignee && t.status !== "done").map((t) => ({ ...t, client: pmap.get(t.partner_id)?.name ?? "" })).sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    };
  });

/* ───────────── Task materials & proof of work ───────────── */

const FILE_KINDS = ["material", "screenshot", "audio", "link", "file"] as const;

async function taskAccess(context: { supabase: unknown; userId: string; claims: unknown }, taskId: string) {
  const sb = await admin();
  const { data: task } = await sb.from("client_project_tasks").select("id, partner_id, assignee, title").eq("id", taskId).maybeSingle();
  if (!task) throw new Error("Task not found.");
  const { data: isAdmin } = await sb.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (isAdmin) return { sb, task, name: "Admin", isAdmin: true };
  const email = (context.claims as { email?: string }).email?.toLowerCase();
  const { rows } = await myMemberships(context.userId, email);
  const me = rows.find((r) => r.partner_id === task.partner_id && r.name === task.assignee);
  if (!me) throw new Error("This task is not assigned to you.");
  return { sb, task, name: me.name, isAdmin: false };
}

export const listTaskFiles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ task_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { sb } = await taskAccess(context, data.task_id);
    const { data: rows } = await sb.from("team_task_files").select("*").eq("task_id", data.task_id).order("created_at", { ascending: false });
    return Promise.all((rows ?? []).map(async (r) => {
      let url = r.link_url;
      if (r.storage_path) url = (await sb.storage.from("team-work").createSignedUrl(r.storage_path, 3600)).data?.signedUrl ?? null;
      return { id: r.id, kind: r.kind, by: r.uploaded_by_name, is_admin: r.is_admin, file_name: r.file_name, mime: r.mime_type, note: r.note, url, created_at: r.created_at };
    }));
  });

export const createTaskUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ task_id: z.string().uuid(), file_name: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { sb, task } = await taskAccess(context, data.task_id);
    const safe = data.file_name.replace(/[^\w.-]+/g, "_").slice(-80);
    const path = `${task.partner_id}/${task.id}/${Date.now()}-${safe}`;
    const { data: up, error } = await sb.storage.from("team-work").createSignedUploadUrl(path);
    if (error || !up) throw new Error("Could not start the upload.");
    return { path, token: up.token };
  });

export const saveTaskFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    task_id: z.string().uuid(),
    kind: z.enum(FILE_KINDS),
    storage_path: z.string().max(400).optional(),
    link_url: z.string().url().max(1000).optional(),
    file_name: z.string().max(200).optional(),
    mime_type: z.string().max(100).optional(),
    note: z.string().trim().max(2000).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { sb, task, name, isAdmin } = await taskAccess(context, data.task_id);
    if (!data.storage_path && !data.link_url) throw new Error("Add a file or a link.");
    if (data.storage_path && !data.storage_path.startsWith(`${task.partner_id}/${task.id}/`)) throw new Error("Invalid file.");
    await sb.from("team_task_files").insert({ task_id: task.id, partner_id: task.partner_id, kind: data.kind, uploaded_by_name: name, is_admin: isAdmin, storage_path: data.storage_path ?? null, link_url: data.link_url ?? null, file_name: data.file_name ?? null, mime_type: data.mime_type ?? null, note: data.note || null });
    const label = { material: "shared material", screenshot: "uploaded a screenshot", audio: "uploaded a call recording", link: "added a link", file: "uploaded a file" }[data.kind];
    await sb.from("team_task_activity").insert({ partner_id: task.partner_id, task_id: task.id, actor_name: name, action: data.kind, detail: `${task.title}: ${label}${data.note ? ` — ${data.note}` : ""}` });
    return { ok: true };
  });

/* ───────────── Shifts, hours & pay ───────────── */

async function worker(context: { userId: string; claims: unknown }) {
  const email = (context.claims as { email?: string }).email?.toLowerCase();
  const { sb, rows } = await myMemberships(context.userId, email);
  if (rows.length === 0) throw new Error("You're not on the team.");
  const { data: paused } = await sb.from("client_team").select("id").eq("user_id", context.userId).eq("hours_paused", true).limit(1);
  return { sb, name: rows[0]?.name ?? "Worker", paused: (paused ?? []).length > 0 };
}
const todayUtc = () => new Date().toISOString().slice(0, 10);

export const getMyShift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { sb, paused } = await worker(context);
    const { payPeriod, summarise, DAILY_HOURS } = await import("./team-pay");
    const p = payPeriod();
    const month = todayUtc().slice(0, 7) + "-01";
    const from = p.start < month ? p.start : month;
    const { data: shifts } = await sb.from("team_shifts").select("id, work_date, active_seconds, ended_at, started_at").eq("user_id", context.userId).gte("work_date", from).order("started_at", { ascending: false });
    const all = shifts ?? [];
    const { data: additions, error: additionsError } = await context.supabase.from("team_pay_hours").select("id, work_date, hours, amount_ghs, reason").eq("user_id", context.userId).gte("work_date", from).order("created_at", { ascending: false });
    if (additionsError) throw new Error("Could not load added earnings.");
    const added = additions ?? [];
    const open = all.find((s) => !s.ended_at) ?? null;
    const today = summarise(all.filter((s) => s.work_date === todayUtc()));
    return {
      paused,
      additions: added,
      open: open ? { id: open.id, started_at: open.started_at } : null,
      today: { ...today, remaining: Math.max(0, DAILY_HOURS - today.hours) },
      period: { ...p, ...summarise(all.filter((s) => s.work_date >= p.start && s.work_date <= p.end), added.filter((s) => s.work_date >= p.start && s.work_date <= p.end)) },
      month: summarise(all.filter((s) => s.work_date >= month), added.filter((s) => s.work_date >= month)) ,
    };
  });

export const startShift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { sb, name, paused } = await worker(context);
    if (paused) throw new Error("Your hours have been paused by the admin. Please contact them.");
    const { data: open } = await sb.from("team_shifts").select("id").eq("user_id", context.userId).is("ended_at", null).limit(1);
    if ((open ?? []).length) return { ok: true };
    await sb.from("team_shifts").insert({ user_id: context.userId, worker_name: name, work_date: todayUtc() });
    return { ok: true };
  });

/** Called every minute while the shift is open; only time with real activity is paid. */
export const shiftBeat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ active: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { sb, name, paused } = await worker(context);
    const { IDLE_MINUTES } = await import("./team-pay");
    const { data: s } = await sb.from("team_shifts").select("*").eq("user_id", context.userId).is("ended_at", null).maybeSingle();
    if (!s) return { state: "off" as const };
    const now = new Date();
    if (paused) {
      await sb.from("team_shifts").update({ ended_at: now.toISOString(), stopped_by_admin: true }).eq("id", s.id);
      return { state: "stopped" as const };
    }
    // A new day closes yesterday's shift so each day is capped separately.
    if (s.work_date !== todayUtc()) {
      await sb.from("team_shifts").update({ ended_at: now.toISOString() }).eq("id", s.id);
      await sb.from("team_shifts").insert({ user_id: context.userId, worker_name: name, work_date: todayUtc() });
      return { state: "working" as const };
    }
    const gap = (now.getTime() - new Date(s.last_active_at).getTime()) / 1000;
    if (data.active) {
      await sb.from("team_shifts").update({ last_active_at: now.toISOString(), active_seconds: s.active_seconds + Math.round(Math.min(gap, 120)), idle_alerted_at: null }).eq("id", s.id);
      return { state: "working" as const };
    }
    if (gap > IDLE_MINUTES * 60 && !s.idle_alerted_at) {
      await sb.from("team_shifts").update({ idle_alerted_at: now.toISOString() }).eq("id", s.id);
      await sb.rpc("notify_admins", { _title: `${name} is idle`, _body: `${name} has had no activity for ${IDLE_MINUTES}+ minutes during their shift.`, _link: "/admin/team" });
    }
    return { state: "idle" as const };
  });

export const endShift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { sb } = await worker(context);
    await sb.from("team_shifts").update({ ended_at: new Date().toISOString() }).eq("user_id", context.userId).is("ended_at", null);
    return { ok: true };
  });

/** Admin: hours, pay and live shift state for every worker. */
export const getTeamHours = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const sb = await admin();
    const { payPeriod, summarise, IDLE_MINUTES } = await import("./team-pay");
    const p = payPeriod();
    const month = todayUtc().slice(0, 7) + "-01";
    const from = p.start < month ? p.start : month;
    const [{ data: shifts }, { data: team }, { data: additions, error: additionsError }] = await Promise.all([
      sb.from("team_shifts").select("user_id, worker_name, work_date, active_seconds, ended_at, last_active_at, stopped_by_admin").gte("work_date", from),
      sb.from("client_team").select("user_id, name, email, hours_paused").not("user_id", "is", null),
      context.supabase.from("team_pay_hours").select("id, user_id, work_date, hours, amount_ghs, reason").gte("work_date", from).order("created_at", { ascending: false }),
    ]);
    if (additionsError) throw new Error("Could not load added earnings.");
    const people = new Map<string, { user_id: string; name: string; email: string | null; paused: boolean }>();
    for (const m of team ?? []) if (m.user_id && !people.has(m.user_id)) people.set(m.user_id, { user_id: m.user_id, name: m.name, email: m.email, paused: !!m.hours_paused || people.get(m.user_id)?.paused === true });
    for (const m of team ?? []) {
      const person = m.user_id ? people.get(m.user_id) : undefined;
      if (person && m.hours_paused) person.paused = true;
    }
    return {
      period: p,
      additions: (additions ?? []).map((a) => ({ ...a, name: people.get(a.user_id)?.name ?? "Worker" })),
      workers: [...people.values()].map((w) => {
        const mine = (shifts ?? []).filter((s) => s.user_id === w.user_id);
        const added = (additions ?? []).filter((s) => s.user_id === w.user_id);
        const open = mine.find((s) => !s.ended_at);
        const idleMin = open ? (Date.now() - new Date(open.last_active_at).getTime()) / 60000 : 0;
        return {
          ...w,
          state: w.paused ? "paused" : !open ? "off" : idleMin > IDLE_MINUTES ? "idle" : "working",
          idle_minutes: Math.floor(idleMin),
          today: summarise(mine.filter((s) => s.work_date === todayUtc())),
          period: summarise(mine.filter((s) => s.work_date >= p.start && s.work_date <= p.end), added.filter((s) => s.work_date >= p.start && s.work_date <= p.end)),
          month: summarise(mine.filter((s) => s.work_date >= month), added.filter((s) => s.work_date >= month)),
        };
      }),
    };
  });

/** Admin: stop (or resume) a worker's hourly count. */
export const addWorkerEarnings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    user_id: z.string().uuid(),
    work_date: z.string().date(),
    amount_ghs: z.number().finite().positive().max(9999999999.99).multipleOf(0.01),
    reason: z.string().trim().min(1).max(500),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    if (data.work_date > todayUtc()) throw new Error("Choose today or an earlier work date.");
    const { payPeriod } = await import("./team-pay");
    const p = payPeriod(new Date(`${data.work_date}T12:00:00Z`));
    const { data: paid, error: paidError } = await context.supabase.from("team_payouts").select("id").eq("user_id", data.user_id).eq("period_start", p.start).limit(1);
    if (paidError) throw new Error("Could not check this worker's payout.");
    if (paid?.length) throw new Error("This period is already marked paid. Choose an unpaid period.");
    const { error } = await context.supabase.from("team_pay_hours").insert({ ...data, hours: 0, recorded_by: context.userId });
    if (error) throw new Error("Could not add earnings. Check that the worker has a login.");
    return { ok: true };
  });

/** Admin: stop (or resume) a worker's hourly count. */
export const setWorkerHoursPaused = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user_id: z.string().uuid(), paused: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const sb = await admin();
    await sb.from("client_team").update({ hours_paused: data.paused }).eq("user_id", data.user_id);
    if (data.paused) await sb.from("team_shifts").update({ ended_at: new Date().toISOString(), stopped_by_admin: true }).eq("user_id", data.user_id).is("ended_at", null);
    return { ok: true };
  });

/** Team member: the client accounts they are assigned to, with links to work on them. */
export const getMyClients = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = (context.claims as { email?: string }).email?.toLowerCase();
    const { sb, rows } = await myMemberships(context.userId, email);
    const ids = [...new Set(rows.map((r) => r.partner_id).filter((x): x is string => !!x))];
    if (ids.length === 0) return [];
    const [{ data: partners }, { data: profs }] = await Promise.all([
      sb.from("partners").select("id, name, sector, website, contact_name, contact_email").in("id", ids),
      sb.from("profiles").select("id, partner_id").in("partner_id", ids),
    ]);
    const userIds = (profs ?? []).map((p) => p.id);
    const { data: stores } = userIds.length
      ? await sb.from("storefronts").select("user_id, handle, display_name, published").in("user_id", userIds)
      : { data: [] as { user_id: string; handle: string; display_name: string; published: boolean }[] };
    return (partners ?? []).map((p) => {
      const owners = new Set((profs ?? []).filter((x) => x.partner_id === p.id).map((x) => x.id));
      return {
        ...p,
        role: rows.find((r) => r.partner_id === p.id)?.role ?? "",
        stores: (stores ?? []).filter((s) => owners.has(s.user_id)).map(({ user_id: _u, ...s }) => s),
      };
    });
  });

/** Admin: daily KnL Manager reports (newest first). */
export const getManagerReports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { data, error } = await context.supabase.from("manager_reports" as never)
      .select("id, report_date, data, created_at").order("report_date", { ascending: false }).limit(14);
    if (error) throw new Error((error as { message: string }).message);
    return (data ?? []) as unknown as { id: string; report_date: string; created_at: string; data: ManagerReportData }[];
  });

/** Admin: run the manager now (assign growth tasks + refresh today's report). */
export const runManagerNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("manager_daily_run" as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export type ManagerReportData = {
  auto_assigned: number; open: number; overdue: number; in_review: number; done_24h: number;
  workers: { name: string; open: number; overdue: number; done_24h: number }[];
};
