import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { memberFeatures, hrMemberFeatures, type HrRole, type HrFeature } from "@/lib/hr";

type Me = { role: HrRole; partnerId: string; memberId: string | null; name: string; agency: string; employeeId: string | null; features: HrFeature[] | null };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function who(_sb: any, userId: string, opts: { allowUnpaid?: boolean } = {}): Promise<Me> {
  const me = await identify(userId);
  if (!opts.allowUnpaid) await (await import("./hr-plan.server")).assertAgencyPlan(me.partnerId);
  return me;
}
async function identify(userId: string): Promise<Me> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const seat = await db.from("hr_members").select("*").eq("user_id", userId).maybeSingle();
  if (seat.data) {
    if (!seat.data.active) throw new Error("Your agency has paused your access. Contact your agency.");
    const p = await db.from("partners").select("name").eq("id", seat.data.partner_id).maybeSingle();
    return { role: seat.data.role as HrRole, partnerId: seat.data.partner_id, memberId: seat.data.id, name: seat.data.name, agency: p.data?.name ?? "", employeeId: seat.data.employee_id, features: memberFeatures(seat.data.role as "recruiter" | "employee", seat.data.features) };
  }
  const ag = await db.from("hr_agencies").select("partner_id,active").eq("owner_user_id", userId).maybeSingle();
  if (!ag.data) throw new Error("The HR dashboard is only for agencies registered by KnL.");
  if (!ag.data.active) throw new Error("Your agency's access is paused. Contact KnL.");
  const t = { partnerId: ag.data.partner_id as string, partnerName: (await db.from("partners").select("name").eq("id", ag.data.partner_id).maybeSingle()).data?.name as string | undefined };
  return { role: "owner", partnerId: t.partnerId, memberId: null, name: "Owner", agency: t.partnerName ?? "", employeeId: null, features: null };
}
const owner = async (sb: unknown, uid: string) => { const me = await who(sb, uid); if (me.role !== "owner") throw new Error("Only the agency owner can do this."); return me; };
const db = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export const getHrHome = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const me = await who(context.supabase, context.userId, { allowUnpaid: true });
  const d = await db();
  const plan = await (await import("./hr-plan.server")).agencyPlan(me.partnerId);
  const tq = d.from("hr_tasks").select("*").eq("partner_id", me.partnerId).order("created_at", { ascending: false }).limit(1000);
  const [members, tasks, placement] = await Promise.all([
    plan.active && me.role === "owner" ? d.from("hr_members").select("id,role,name,email,employee_id,active,created_at,features").eq("partner_id", me.partnerId).order("created_at") : Promise.resolve({ data: [] }),
    !plan.active ? Promise.resolve({ data: [] }) : me.role === "owner" ? tq : tq.eq("member_id", me.memberId!),
    plan.active && me.employeeId ? d.from("recruit_employees").select("name,role,start_date,end_date,status,client_id").eq("id", me.employeeId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const ag = await d.from("hr_agencies").select("brand_name,brand_tagline,brand_color,brand_logo").eq("partner_id", me.partnerId).maybeSingle();
  const brand = { name: (ag.data?.brand_name as string | null) ?? null, tagline: (ag.data?.brand_tagline as string | null) ?? null, color: (ag.data?.brand_color as string | null) ?? null, logo: (ag.data?.brand_logo as string | null) ?? null };
  const clientName = placement.data?.client_id ? (await d.from("recruit_clients").select("name").eq("id", placement.data.client_id).maybeSingle()).data?.name ?? null : null;
  return {
    me,
    plan,
    brand,
    members: (members.data ?? []) as { id: string; role: "recruiter" | "employee"; name: string; email: string; employee_id: string | null; active: boolean; created_at: string; features: string[] | null }[],
    tasks: (tasks.data ?? []) as { id: string; member_id: string; client_id: string | null; title: string; preset: string | null; instructions: string | null; due_date: string | null; priority: string; status: string; submission_note: string | null; submission_link: string | null; review_note: string | null; submitted_at: string | null; approved_at: string | null; created_at: string; entity_type: "general" | "candidates" | "clients" | "jobs" | "employees" | "forms" | "documents"; entity_id: string | null; record_label: string | null; progress_note: string | null; progress_at: string | null; started_at: string | null }[],
    placement: placement.data ? { ...(placement.data as { name: string; role: string | null; start_date: string | null; end_date: string | null; status: string }), client: clientName } : null,
  };
});

export const createHrMember = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(8, "Password must be at least 8 characters").max(72), role: z.enum(["recruiter", "employee"]), employee_id: z.string().uuid().nullable().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const me = await owner(context.supabase, context.userId);
    const d = await db();
    if (data.employee_id) { const e = await d.from("recruit_employees").select("id").eq("id", data.employee_id).eq("partner_id", me.partnerId).maybeSingle(); if (!e.data) throw new Error("Employee record not found."); }
    const u = await d.auth.admin.createUser({ email: data.email, password: data.password, email_confirm: true, user_metadata: { contact_name: data.name, hr_agency: me.partnerId } });
    if (u.error || !u.data.user) throw new Error(/already/i.test(u.error?.message ?? "") ? "That email already has an account. Use a different email." : "Could not create the login.");
    const r = await d.from("hr_members").insert({ partner_id: me.partnerId, user_id: u.data.user.id, role: data.role, name: data.name, email: data.email, employee_id: data.employee_id ?? null });
    if (r.error) { await d.auth.admin.deleteUser(u.data.user.id); throw new Error("Could not add this person."); }
    return { ok: true };
  });

export const updateHrMember = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), active: z.boolean().optional(), password: z.string().min(8).max(72).optional(), remove: z.boolean().optional(), features: z.array(z.enum(hrMemberFeatures.map((f) => f.key) as [HrFeature, ...HrFeature[]])).max(20).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const me = await owner(context.supabase, context.userId);
    const d = await db();
    const m = await d.from("hr_members").select("user_id").eq("id", data.id).eq("partner_id", me.partnerId).maybeSingle();
    if (!m.data) throw new Error("Team member not found.");
    if (data.remove) { await d.from("hr_members").delete().eq("id", data.id); await d.auth.admin.deleteUser(m.data.user_id); return { ok: true }; }
    if (data.password) { const r = await d.auth.admin.updateUserById(m.data.user_id, { password: data.password }); if (r.error) throw new Error("Could not set the password."); }
    if (data.active !== undefined) await d.from("hr_members").update({ active: data.active }).eq("id", data.id);
    if (data.features) { const r = await d.from("hr_members").update({ features: data.features }).eq("id", data.id); if (r.error) throw new Error("Could not save features."); }
    return { ok: true };
  });

export const saveHrTask = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    member_id: z.string().uuid(), client_id: z.string().uuid().nullable().optional(), title: z.string().trim().min(1).max(150), preset: z.string().max(40).nullable().optional(),
    instructions: z.string().trim().min(1, "Add clear instructions for the assigned person.").max(4000), due_date: z.string().max(10).nullable().optional(), priority: z.enum(["low", "normal", "high"]).default("normal"),
    entity_type: z.enum(["general", "candidates", "clients", "jobs", "employees", "forms", "documents"]).default("general"), entity_id: z.string().uuid().nullable().optional(), record_label: z.string().trim().max(180).nullable().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = await owner(context.supabase, context.userId);
    const d = await db();
    const m = await d.from("hr_members").select("id").eq("id", data.member_id).eq("partner_id", me.partnerId).eq("active", true).maybeSingle();
    if (!m.data) throw new Error("Choose an active team member from your agency.");
    if (data.entity_type === "general" && data.entity_id) throw new Error("General work cannot be linked to a record.");
    if (data.entity_type !== "general" && !data.entity_id) throw new Error("Choose the record to assign.");
    let recordLabel = data.record_label || null;
    if (data.entity_type !== "general") {
      const tables = { candidates: "recruit_candidates", clients: "recruit_clients", jobs: "recruit_jobs", employees: "recruit_employees", forms: "recruit_forms", documents: "hr_documents" } as const;
      const record = await d.from(tables[data.entity_type]).select("*").eq("id", data.entity_id!).eq("partner_id", me.partnerId).maybeSingle();
      if (!record.data) throw new Error("That record does not belong to your agency.");
      const row = record.data as { name?: string | null; title?: string | null };
      recordLabel = row.name ?? row.title ?? recordLabel ?? "Linked record";
    }
    const r = await d.from("hr_tasks").insert({
      member_id: data.member_id, title: data.title, preset: data.preset ?? null, instructions: data.instructions, due_date: data.due_date || null, priority: data.priority,
      entity_type: data.entity_type, entity_id: data.entity_type === "general" ? null : data.entity_id!, record_label: data.entity_type === "general" ? null : recordLabel,
      client_id: data.entity_type === "clients" ? data.entity_id! : data.client_id ?? null, partner_id: me.partnerId,
    });
    if (r.error) throw new Error("Could not assign the task.");
    return { ok: true };
  });

export const actOnHrTask = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), action: z.enum(["start", "progress", "submit", "approve", "return", "delete"]), note: z.string().trim().max(4000).optional(), link: z.string().trim().max(500).url().or(z.literal("")).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const me = await who(context.supabase, context.userId);
    const d = await db();
    const t = await d.from("hr_tasks").select("id,member_id,status").eq("id", data.id).eq("partner_id", me.partnerId).maybeSingle();
    if (!t.data) throw new Error("Task not found.");
    if (data.action === "start" || data.action === "progress") {
      if (t.data.member_id !== me.memberId) throw new Error("Only the assigned person can update this task.");
      if (t.data.status === "approved" || t.data.status === "submitted") throw new Error("This task is already waiting for review or approved.");
      if (data.action === "progress" && !data.note) throw new Error("Write a short progress update.");
      const now = new Date().toISOString();
      const r = await d.from("hr_tasks").update({ status: "in_progress", progress_note: data.note || "Work started", progress_at: now, ...(t.data.status === "todo" || t.data.status === "returned" ? { started_at: now } : {}) }).eq("id", data.id);
      if (r.error) throw new Error("Could not save your progress.");
      return { ok: true };
    }
    if (data.action === "submit") {
      if (t.data.member_id !== me.memberId) throw new Error("Only the assigned person can submit this task.");
      if (t.data.status === "approved") throw new Error("This task is already approved.");
      if (!data.note) throw new Error("Describe the work you did.");
      await d.from("hr_tasks").update({ status: "submitted", submission_note: data.note, submission_link: data.link || null, submitted_at: new Date().toISOString() }).eq("id", data.id);
      return { ok: true };
    }
    if (me.role !== "owner") throw new Error("Only the agency owner can review tasks.");
    if (data.action === "delete") await d.from("hr_tasks").delete().eq("id", data.id);
    else if (data.action === "approve") await d.from("hr_tasks").update({ status: "approved", approved_at: new Date().toISOString(), review_note: data.note || null }).eq("id", data.id);
    else await d.from("hr_tasks").update({ status: "returned", review_note: data.note || "Please revise." }).eq("id", data.id);
    return { ok: true };
  });

export const saveHrBrand = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    name: z.string().trim().max(80).nullable(),
    tagline: z.string().trim().max(140).nullable(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid colour").nullable(),
    logo: z.string().max(400_000, "Logo is too large — use an image under 250 KB").refine((v) => /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(v), "Logo must be a PNG, JPG, WEBP or SVG image").nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const me = await owner(context.supabase, context.userId);
    const r = await (await db()).from("hr_agencies").update({ brand_name: data.name || null, brand_tagline: data.tagline || null, brand_color: data.color, brand_logo: data.logo }).eq("partner_id", me.partnerId);
    if (r.error) throw new Error("Could not save your branding.");
    return { ok: true };
  });
