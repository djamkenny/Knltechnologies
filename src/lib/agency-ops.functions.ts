import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
export const PAY_METHODS = ["mtn_momo", "telecel_cash", "airteltigo_money", "bank", "cash"] as const;

/* ───── Payouts ───── */

/** Admin: mark a worker's two-week period as paid. Hours/amount are computed from shifts, never typed in. */
export const recordPayout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    user_id: z.string().uuid(), period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    method: z.enum(PAY_METHODS), reference: z.string().trim().max(200).optional(), note: z.string().trim().max(500).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const sb = await admin();
    const { payPeriod, summarise } = await import("./team-pay");
    const p = payPeriod(new Date(`${data.period_start}T12:00:00Z`));
    if (p.start !== data.period_start) throw new Error("Invalid pay period.");
    const [{ data: shifts, error: shiftsError }, { data: m }, { data: profile, error: profileError }, { data: additions, error: additionsError }] = await Promise.all([
      sb.from("team_shifts").select("work_date, active_seconds").eq("user_id", data.user_id).gte("work_date", p.start).lte("work_date", p.end),
      sb.from("client_team").select("name").eq("user_id", data.user_id).limit(1).maybeSingle(),
      sb.from("worker_profiles").select("payment_method, account_name, account_number, bank_name, bank_branch").eq("user_id", data.user_id).maybeSingle(),
      context.supabase.from("team_pay_hours").select("work_date, hours, amount_ghs").eq("user_id", data.user_id).gte("work_date", p.start).lte("work_date", p.end),
    ]);
    if (!m) throw new Error("Worker not found.");
    if (profileError) throw new Error("Could not read worker payment details.");
    if (shiftsError || additionsError) throw new Error("Could not calculate worker pay.");
    const destination = profile && profile.payment_method === data.method ? {
      method: profile.payment_method, account_name: profile.account_name, account_number: profile.account_number, bank_name: profile.bank_name, bank_branch: profile.bank_branch,
    } : null;
    const s = summarise(shifts ?? [], additions ?? []);
    const { error } = await sb.from("team_payouts").upsert({
      user_id: data.user_id, worker_name: m?.name ?? "", period_start: p.start, period_end: p.end,
      hours: s.hours, amount_ghs: s.ghs, method: data.method, reference: data.reference || null, note: data.note || null, paid_at: new Date().toISOString(), payment_destination: destination,
    }, { onConflict: "user_id,period_start" });
    if (error) throw new Error(error.message);
    return { ok: true, hours: s.hours, ghs: s.ghs };
  });

export const listPayouts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { data } = await context.supabase.from("team_payouts").select("*").order("paid_at", { ascending: false }).limit(200);
    return data ?? [];
  });

export const getMyPayouts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("team_payouts").select("id, period_start, period_end, hours, amount_ghs, method, reference, paid_at").eq("user_id", context.userId).order("period_start", { ascending: false });
    return data ?? [];
  });

/* ───── Review / QA ───── */

export const listReviewQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const sb = context.supabase;
    const { data: tasks } = await sb.from("client_project_tasks").select("id, partner_id, title, assignee, category, updated_at").eq("status", "internal_review").order("updated_at");
    const ids = [...new Set((tasks ?? []).map((t) => t.partner_id))];
    const { data: partners } = ids.length ? await sb.from("partners").select("id, name, slug").in("id", ids) : { data: [] };
    const pm = new Map((partners ?? []).map((p) => [p.id, p]));
    return (tasks ?? []).map((t) => ({ ...t, client: pm.get(t.partner_id)?.name ?? "Client", slug: pm.get(t.partner_id)?.slug ?? "" }));
  });

export const reviewTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), decision: z.enum(["approve", "revise"]), note: z.string().trim().max(1000).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const sb = context.supabase;
    if (data.decision === "revise" && !data.note) throw new Error("Tell the worker what to fix.");
    const { data: t } = await sb.from("client_project_tasks").select("id, partner_id, title").eq("id", data.id).maybeSingle();
    if (!t) throw new Error("Task not found.");
    const status = data.decision === "approve" ? "done" : "in_progress";
    const { error } = await sb.from("client_project_tasks").update({ status, review_note: data.decision === "revise" ? data.note ?? null : null, updated_at: new Date().toISOString() }).eq("id", t.id);
    if (error) throw new Error(error.message);
    await sb.from("team_task_activity").insert({ partner_id: t.partner_id, task_id: t.id, actor_name: "Admin", action: "status", detail: data.decision === "approve" ? `${t.title}: approved ✓` : `${t.title}: revisions requested — ${data.note}` });
    return { ok: true };
  });

/* ───── Templates ───── */

export const applyCampaignTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ partner_id: z.string().uuid(), template: z.string().max(60), start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), assignee: z.string().max(200).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { expandTemplate } = await import("./campaign-templates");
    const rows = expandTemplate(data.template, data.start, data.assignee || null).map((r) => ({ ...r, partner_id: data.partner_id }));
    const { error } = await context.supabase.from("client_project_tasks").insert(rows);
    if (error) throw new Error(error.message);
    return { count: rows.length };
  });

/* ───── Client report (no worker names, pay or internal notes) ───── */

export const getClientReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ partner_id: z.string().uuid(), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const sb = context.supabase;
    const end = `${data.to}T23:59:59Z`;
    const [{ data: p }, { data: tasks }, { data: files }] = await Promise.all([
      sb.from("partners").select("name").eq("id", data.partner_id).maybeSingle(),
      sb.from("client_project_tasks").select("id, title, category, status, updated_at").eq("partner_id", data.partner_id),
      sb.from("team_task_files").select("kind, link_url, created_at").eq("partner_id", data.partner_id).eq("is_admin", false).gte("created_at", data.from).lte("created_at", end),
    ]);
    const done = (tasks ?? []).filter((t) => t.status === "done" && t.updated_at >= data.from && t.updated_at <= end);
    const f = files ?? [];
    return {
      client: p?.name ?? "Client", from: data.from, to: data.to,
      delivered: done.map((t) => ({ title: t.title, category: t.category, date: t.updated_at.slice(0, 10) })),
      inProgress: (tasks ?? []).filter((t) => t.status !== "done").length,
      calls: f.filter((x) => x.kind === "audio").length,
      screenshots: f.filter((x) => x.kind === "screenshot").length,
      links: f.filter((x) => x.kind === "link" && x.link_url).map((x) => x.link_url as string),
    };
  });
