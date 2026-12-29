import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { planActiveUntil } from "@/lib/hr-plan";

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export const listHrAgencies = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await requireAdminScope(context.supabase, context.userId);
  const d = await admin();
  const ag = await d.from("hr_agencies").select("partner_id,owner_user_id,active,free_access,created_at").order("created_at", { ascending: false });
  if (ag.error) throw new Error("Could not load HR agencies.");
  const ids = (ag.data ?? []).map((a) => a.partner_id);
  if (!ids.length) return [];
  const [p, prof, mem, emp, pay] = await Promise.all([
    d.from("partners").select("id,name,contact_email,contact_name").in("id", ids),
    d.from("profiles").select("id,email").in("id", (ag.data ?? []).map((a) => a.owner_user_id)),
    d.from("hr_members").select("partner_id,role").in("partner_id", ids),
    d.from("recruit_employees").select("partner_id,status").in("partner_id", ids),
    d.from("hr_plan_payments").select("partner_id,status,active_until").in("partner_id", ids).eq("status", "paid"),
  ]);
  if (p.error || prof.error || mem.error || emp.error || pay.error) throw new Error("Could not load HR agency management details.");
  return (ag.data ?? []).map((a) => {
    const pr = p.data?.find((x) => x.id === a.partner_id);
    return { partnerId: a.partner_id, paidUntil: planActiveUntil((pay.data ?? []).filter((x) => x.partner_id === a.partner_id)), freeAccess: a.free_access, active: a.active, createdAt: a.created_at, name: pr?.name ?? "—", contact: pr?.contact_name ?? null, email: prof.data?.find((x) => x.id === a.owner_user_id)?.email ?? pr?.contact_email ?? "",
      recruiters: mem.data?.filter((m) => m.partner_id === a.partner_id && m.role === "recruiter").length ?? 0,
      employees: emp.data?.filter((m) => m.partner_id === a.partner_id && m.status === "active").length ?? 0 };
  });
});

export const registerHrAgency = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ agency: z.string().trim().min(2).max(120), contact: z.string().trim().min(1).max(120), phone: z.string().trim().max(40).optional(), email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(8, "Password must be at least 8 characters").max(72) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const d = await admin();
    const u = await d.auth.admin.createUser({ email: data.email, password: data.password, email_confirm: true, user_metadata: { business_name: data.agency, contact_name: data.contact, phone: data.phone ?? "", industry: "Recruitment agency" } });
    if (u.error || !u.data.user) throw new Error(/already/i.test(u.error?.message ?? "") ? "That email already has an account. Use a different email." : "Could not create the agency login.");
    const { ensureWorkspace } = await import("./workspace.server");
    const pid = await ensureWorkspace(u.data.user.id, { force: true });
    if (!pid) { await d.auth.admin.deleteUser(u.data.user.id); throw new Error("Could not create the agency account."); }
    await d.from("business_profiles").update({ industry: "Recruitment agency", business_type: "Recruitment agency" } as never).eq("partner_id", pid);
    const r = await d.from("hr_agencies").insert({ partner_id: pid, owner_user_id: u.data.user.id, created_by: context.userId });
    if (r.error) throw new Error("Could not register the agency.");
    return { ok: true };
  });

export const updateHrAgency = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ partnerId: z.string().uuid(), active: z.boolean().optional(), freeAccess: z.boolean().optional(), password: z.string().min(8).max(72).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const d = await admin();
    const a = await d.from("hr_agencies").select("owner_user_id").eq("partner_id", data.partnerId).maybeSingle();
    if (a.error) throw new Error("Could not load agency.");
    if (!a.data) throw new Error("Agency not found.");
    if (data.password) { const r = await d.auth.admin.updateUserById(a.data.owner_user_id, { password: data.password }); if (r.error) throw new Error("Could not set the password."); }
    const updates: { active?: boolean; free_access?: boolean } = {};
    if (data.active !== undefined) updates.active = data.active;
    if (data.freeAccess !== undefined) updates.free_access = data.freeAccess;
    if (Object.keys(updates).length) {
      const { error } = await d.from("hr_agencies").update(updates).eq("partner_id", data.partnerId);
      if (error) throw new Error("Could not update the agency.");
    }
    return { ok: true };
  });

/** Admin records a month the agency paid outside the app (or a free month): adds 30 days. */
export const addHrAgencyMonth = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ partnerId: z.string().uuid(), note: z.string().trim().max(200).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const a = await (await admin()).from("hr_agencies").select("partner_id").eq("partner_id", data.partnerId).maybeSingle();
    if (!a.data) throw new Error("Agency not found.");
    const { recordManualMonth } = await import("./hr-plan.server");
    return { until: await recordManualMonth(data.partnerId, context.userId, data.note ?? "") };
  });
