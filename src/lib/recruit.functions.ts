import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveTarget } from "@/lib/business.functions";
import { inferCategory } from "@/lib/hr-matching";
import { profileFromAnswers, profileKeys, candidateSchema, checkAnswers, clientSchema, employeeSchema, formSchema, jobSchema, type FormField } from "@/lib/recruit";

const UPLOAD_TYPES = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/jpeg", "image/png", "image/webp"];
const tables = { clients: "recruit_clients", jobs: "recruit_jobs", candidates: "recruit_candidates", employees: "recruit_employees", forms: "recruit_forms" } as const;
type Entity = keyof typeof tables;
const schemas = { clients: clientSchema, jobs: jobSchema, candidates: candidateSchema, employees: employeeSchema, forms: formSchema };
const entity = z.enum(["clients", "jobs", "candidates", "employees", "forms"]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function partner(sb: any, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const seat = await supabaseAdmin.from("hr_members").select("partner_id,role,active").eq("user_id", userId).maybeSingle();
  if (seat.data) { if (seat.data.active && seat.data.role === "recruiter") { await (await import("./hr-plan.server")).assertAgencyPlan(seat.data.partner_id as string); return seat.data.partner_id as string; } throw new Error("You don't have access to agency records."); }
  const { assertUserModule } = await import("./business-modules.server");
  const t = await resolveTarget(sb, userId, {});
  await Promise.any(["rclients", "candidates", "workforce", "forms"].map((k) => assertUserModule(sb, userId, k as never))).catch(() => { throw new Error("Turn on the recruitment tools in Settings first."); });
  return t.partnerId as string;
}

export const getRecruitData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase;
    const pid = await partner(sb, context.userId);
    const q = (t: string, cols = "*") => sb.from(t as never).select(cols).eq("partner_id", pid).order("created_at", { ascending: false }).limit(1000);
    const [clients, jobs, candidates, employees, forms, responses] = await Promise.all([q(tables.clients), q(tables.jobs), q(tables.candidates), q(tables.employees), q(tables.forms), q("recruit_form_responses", "id,form_id,answers,created_at")]);
    for (const r of [clients, jobs, candidates, employees, forms, responses]) if (r.error) throw new Error("Could not load your recruitment records.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const agency = (await supabaseAdmin.from("hr_agencies").select("owner_user_id,auto_screen_system,auto_screen_ai").eq("partner_id", pid).maybeSingle()).data;
    /* eslint-disable @typescript-eslint/no-explicit-any */
    return {
      clients: (clients.data ?? []) as any[], jobs: (jobs.data ?? []) as any[], candidates: (candidates.data ?? []) as any[],
      employees: (employees.data ?? []) as any[], forms: (forms.data ?? []) as any[],
      responses: (responses.data ?? []) as { id: string; form_id: string; answers: Record<string, string>; created_at: string }[],
      screening: { system: agency?.auto_screen_system ?? true, ai: agency?.auto_screen_ai ?? false, owner: !!agency && agency.owner_user_id === context.userId, agency: !!agency },
    } as { screening: { system: boolean; ai: boolean; owner: boolean; agency: boolean }; clients: Rec[]; jobs: Rec[]; candidates: Rec[]; employees: Rec[]; forms: Rec[]; responses: { id: string; form_id: string; answers: Record<string, string>; created_at: string }[] };
  });
type K = "name" | "title" | "status" | "stage" | "email" | "phone" | "industry" | "contact_name" | "notes" | "location" | "salary" | "job_type" | "openings" | "description" | "client_id" | "job_id" | "candidate_id" | "skills" | "experience" | "source" | "role" | "start_date" | "end_date" | "pay_rate" | "bill_rate" | "kind" | "slug" | "active" | "fields" | "created_at" | "response_id" | "age" | "hometown" | "marital_status" | "children" | "years_experience" | "accommodation" | "ai_score" | "ai_reason" | "ai_action" | "ai_screened_at" | "category" | "requirements" | "job_category" | "preferred_location";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Rec = { id: string } & { [P in K]: any };

export const saveRecruit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => {
    const o = z.object({ entity, values: z.record(z.string(), z.unknown()) }).parse(d);
    return { entity: o.entity as Entity, values: schemas[o.entity].parse(o.values) as Record<string, unknown> & { id?: string } };
  })
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const pid = await partner(sb, context.userId);
    const { id, ...v } = data.values;
    const row: Record<string, unknown> = { ...v, partner_id: pid };
    if (data.entity === "forms" && !id) row["slug"] = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
    const tb = sb.from(tables[data.entity] as never);
    const r = id ? await tb.update(row as never).eq("id", id).eq("partner_id", pid).select("id").single() : await tb.insert(row as never).select("id").single();
    if (r.error) throw new Error("Could not save. Please check the details and try again.");
    return { id: (r.data as { id: string }).id };
  });

export const deleteRecruit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ entity: z.enum(["clients", "jobs", "candidates", "employees", "forms", "responses"]), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const pid = await partner(sb, context.userId);
    const t = data.entity === "responses" ? "recruit_form_responses" : tables[data.entity];
    const r = await sb.from(t as never).delete().eq("id", data.id).eq("partner_id", pid);
    if (r.error) throw new Error("Could not delete this record.");
    return { ok: true };
  });

/** Moves a candidate to "Placed" and creates their employee record in one step. */
export const hireCandidate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), start_date: z.string().max(10).optional(), pay_rate: z.coerce.number().min(0).optional(), bill_rate: z.coerce.number().min(0).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const pid = await partner(sb, context.userId);
    const c = await sb.from("recruit_candidates").select("*").eq("id", data.id).eq("partner_id", pid).maybeSingle();
    if (!c.data) throw new Error("Candidate not found.");
    const job = c.data.job_id ? (await sb.from("recruit_jobs").select("title,client_id").eq("id", c.data.job_id).maybeSingle()).data : null;
    const e = await sb.from("recruit_employees").insert({ partner_id: pid, candidate_id: c.data.id, job_id: c.data.job_id, client_id: job?.client_id ?? null, name: c.data.name, email: c.data.email, phone: c.data.phone, role: job?.title ?? null, start_date: data.start_date || new Date().toISOString().slice(0, 10), pay_rate: data.pay_rate ?? null, bill_rate: data.bill_rate ?? null });
    if (e.error) throw new Error("Could not create the employee record.");
    await sb.from("recruit_candidates").update({ stage: "placed" }).eq("id", c.data.id);
    return { ok: true };
  });

export const getPublicForm = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().regex(/^[a-z0-9]{6,20}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const f = await db.from("recruit_forms").select("title,description,kind,fields,active,partner_id,job_id").eq("slug", data.slug).maybeSingle();
    if (!f.data || !f.data.active) return null;
    const [biz, job] = await Promise.all([
      db.from("partners").select("name").eq("id", f.data.partner_id).maybeSingle(),
      f.data.job_id ? db.from("recruit_jobs").select("title,location,job_type,salary,description,status").eq("id", f.data.job_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    return { title: f.data.title, description: f.data.description, kind: f.data.kind, fields: f.data.fields as FormField[], business: (biz.data as { name?: string } | null)?.name ?? "", job: job.data as null | { title: string; location: string | null; job_type: string; salary: string | null; description: string | null; status: string } };
  });

export const submitPublicForm = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error("Invalid form submission.");
    const base = z.object({ slug: z.string().regex(/^[a-z0-9]{6,20}$/), answers: z.record(z.string().max(40), z.string().max(4000)), website: z.string().max(200).optional() }).parse(JSON.parse(String(d.get("payload") ?? "{}")));
    const files: Record<string, File> = {};
    for (const [k, v] of d.entries()) {
      if (!k.startsWith("file:") || !(v instanceof File) || v.size === 0) continue;
      if (v.size > 10 * 1024 * 1024) throw new Error("Each file must be under 10 MB.");
      if (!UPLOAD_TYPES.includes(v.type)) throw new Error("Upload a PDF, Word document or image.");
      files[k.slice(5)] = v;
    }
    return { ...base, files };
  })
  .handler(async ({ data }) => {
    if (data.website) return { ok: true as const }; // honeypot
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const f = await db.from("recruit_forms").select("id,kind,fields,active,partner_id,job_id").eq("slug", data.slug).maybeSingle();
    if (!f.data || !f.data.active) return { ok: false as const, error: "This form is no longer accepting responses." };
    const fields = f.data.fields as FormField[];
    const fileFields = fields.filter((x) => x.type === "file" && data.files[x.id]);
    const raw: Record<string, string> = { ...data.answers };
    for (const x of fields) if (x.type === "file") { const fl = data.files[x.id]; if (fl) raw[x.id] = fl.name; else delete raw[x.id]; }
    const chk = checkAnswers(fields, raw);
    if (!chk.ok) return { ok: false as const, error: chk.error };
    const a = chk.answers;
    const uploaded: { field: FormField; path: string; name: string; file: File }[] = [];
    for (const x of fileFields) {
      const file = data.files[x.id]!;
      const name = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 150) || "document";
      const path = `${f.data.partner_id}/forms/${crypto.randomUUID()}/${name}`;
      const up = await db.storage.from("hr-documents").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
      if (up.error) { if (uploaded.length) await db.storage.from("hr-documents").remove(uploaded.map((u) => u.path)); return { ok: false as const, error: `Could not upload ${x.label}. Please try again.` }; }
      uploaded.push({ field: x, path, name, file });
      a[x.id] = `File: ${name}`;
    }
    const r = await db.from("recruit_form_responses").insert({ partner_id: f.data.partner_id, form_id: f.data.id, answers: a }).select("id").single();
    if (r.error) return { ok: false as const, error: "Could not send your response. Please try again." };
    if (f.data.kind === "application" && a["name"]) {
      const extra = Object.entries(a).filter(([k]) => !["name", "email", "phone", "skills", "experience", ...profileKeys].includes(k)).map(([k, v]) => `${k}: ${v}`).join("\n");
      const profile = profileFromAnswers(a);
      // System auto-screening: an applicant who did not pick a job type is grouped by the vacancy or skills they gave.
      if (!profile.job_category) {
        const [ag, job] = await Promise.all([db.from("hr_agencies").select("auto_screen_system").eq("partner_id", f.data.partner_id).maybeSingle(), f.data.job_id ? db.from("recruit_jobs").select("title,category").eq("id", f.data.job_id).maybeSingle() : Promise.resolve({ data: null })]);
        if (ag.data?.auto_screen_system ?? true) profile.job_category = job.data?.category || inferCategory(job.data?.title) || inferCategory(a["skills"]);
      }
      const c = await db.from("recruit_candidates").insert({ partner_id: f.data.partner_id, job_id: f.data.job_id, name: a["name"], email: a["email"] ?? null, phone: a["phone"] ?? null, skills: a["skills"] ?? null, experience: a["experience"] ?? null, source: "Online form", notes: extra || null, response_id: r.data.id, ...profile }).select("id").single();
      const owner = uploaded.length ? await db.from("hr_agencies").select("owner_user_id").eq("partner_id", f.data.partner_id).maybeSingle() : null;
      if (c.data && owner?.data && uploaded.length) await db.from("hr_documents").insert(uploaded.map((u) => ({ partner_id: f.data!.partner_id, entity: "candidates", record_id: c.data.id, category: /photo|picture|headshot/i.test(u.field.id + u.field.label) && u.file.type.startsWith("image/") ? "Photo" : /cv|resume/i.test(u.field.id + u.field.label) ? "CV" : u.field.label.slice(0, 80), name: u.name, path: u.path, mime_type: u.file.type, size_bytes: u.file.size, uploaded_by: owner.data!.owner_user_id })));
    }
    if (f.data.kind === "client" && (a["company"] || a["name"])) {
      const notes = [a["role_needed"] && `Needs: ${a["role_needed"]}`, a["headcount"] && `Headcount: ${a["headcount"]}`, a["details"]].filter(Boolean).join("\n");
      await db.from("recruit_clients").insert({ partner_id: f.data.partner_id, name: a["company"] || a["name"]!, contact_name: a["name"] ?? null, email: a["email"] ?? null, phone: a["phone"] ?? null, status: "lead", notes: notes || null });
    }
    return { ok: true as const, ...(f.data.kind === "application" && a["name"] ? { screen: r.data.id as string } : {}) };
  });
