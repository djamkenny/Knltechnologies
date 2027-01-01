import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveTarget } from "@/lib/business.functions";
import { inferCategory } from "@/lib/hr-matching";
import { profileFromAnswers, profileKeys, candidateSchema, checkAnswers, clientSchema, employeeSchema, formFieldSchema, formSchema, jobSchema, isPhotoUploadField, isPhotoUploadMimeType, photoUploadCount, type FormField } from "@/lib/recruit";
import type { HrFeature } from "@/lib/hr";

const UPLOAD_TYPES = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/jpeg", "image/png", "image/webp"];
const tables = { clients: "recruit_clients", jobs: "recruit_jobs", candidates: "recruit_candidates", employees: "recruit_employees", forms: "recruit_forms" } as const;
type Entity = keyof typeof tables;
const schemas = { clients: clientSchema, jobs: jobSchema, candidates: candidateSchema, employees: employeeSchema, forms: formSchema };
const entity = z.enum(["clients", "jobs", "candidates", "employees", "forms"]);
const recruitDataFeatures = ["rclients", "candidates", "records", "workforce", "forms", "hiring", "documents", "fees"] as const;
export type RecruitDataFeature = (typeof recruitDataFeatures)[number];
type RecruitDataKey = "clients" | "jobs" | "candidates" | "employees" | "forms" | "responses";
type ApplicationUpdateRecord = {
  id: string;
  candidate_id: string;
  response_id: string;
  requested_fields: string[];
  instructions: string;
  status: "pending" | "completed" | "cancelled";
  expires_at: string;
  created_at: string;
  completed_at: string | null;
};
const allRecruitDataKeys: RecruitDataKey[] = ["clients", "jobs", "candidates", "employees", "forms", "responses"];
const recruitDataByFeature: Record<RecruitDataFeature, RecruitDataKey[]> = {
  rclients: ["clients", "jobs", "candidates", "employees"],
  candidates: ["clients", "jobs", "candidates", "forms", "responses"],
  records: ["clients", "jobs", "candidates", "forms", "responses"],
  workforce: ["clients", "jobs", "employees"],
  forms: ["jobs", "forms", "responses"],
  hiring: ["clients", "candidates", "employees"],
  documents: ["clients", "candidates", "employees"],
  fees: ["clients", "employees"],
};
const entityFeatures: Record<Entity, RecruitDataFeature> = {
  clients: "rclients",
  jobs: "rclients",
  candidates: "candidates",
  employees: "workforce",
  forms: "forms",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function partner(sb: any, userId: string, feature?: RecruitDataFeature) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const seat = await supabaseAdmin.from("hr_members").select("partner_id").eq("user_id", userId).maybeSingle();
  const agencyOwner = await supabaseAdmin.from("hr_agencies").select("partner_id").eq("owner_user_id", userId).maybeSingle();
  if (seat.data || agencyOwner.data) {
    if (seat.data && !feature) throw new Error("Open an enabled HR page to load agency records.");
    const scope = await (await import("./hr-operations.server")).operationsScope(userId, (feature ?? "candidates") as HrFeature);
    return { partnerId: scope.partnerId, db: scope.db };
  }
  const { assertUserModule } = await import("./business-modules.server");
  const t = await resolveTarget(sb, userId, {});
  const moduleForFeature = feature === "rclients" || feature === "candidates" || feature === "workforce" || feature === "forms" ? feature : null;
  if (moduleForFeature) await assertUserModule(sb, userId, moduleForFeature as never);
  else await Promise.any(["rclients", "candidates", "workforce", "forms"].map((k) => assertUserModule(sb, userId, k as never))).catch(() => { throw new Error("Turn on the recruitment tools in Settings first."); });
  return { partnerId: t.partnerId as string, db: sb };
}

export const getRecruitData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ feature: z.enum(recruitDataFeatures).optional() }).optional().parse(d) ?? {})
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const scope = await partner(sb, context.userId, data.feature);
    const d = scope.db;
    const visible = new Set(data.feature ? recruitDataByFeature[data.feature] : allRecruitDataKeys);
    const q = (t: string, cols = "*") => d.from(t as never).select(cols).eq("partner_id", scope.partnerId).order("created_at", { ascending: false }).limit(1000);
    const [clients, jobs, candidates, employees, forms, responses, appointments, applicationUpdates] = await Promise.all([
      q(tables.clients),
      q(tables.jobs),
      q(tables.candidates),
      q(tables.employees),
      q(tables.forms),
      q("recruit_form_responses", "id,form_id,answers,created_at"),
      visible.has("candidates")
        ? d
            .from("hr_hiring_events")
            .select("id,candidate_id,kind,scheduled_at,outcome,location,notes,client_id,member_id")
            .eq("partner_id", scope.partnerId)
            .order("scheduled_at", { ascending: false })
            .limit(1000)
        : Promise.resolve({ data: [], error: null }),
      data.feature === "candidates" || data.feature === "records"
        ? q("recruit_application_updates", "id,candidate_id,response_id,requested_fields,instructions,status,expires_at,created_at,completed_at")
        : Promise.resolve({ data: [], error: null }),
    ]);
    for (const r of [clients, jobs, candidates, employees, forms, responses, appointments, applicationUpdates]) if (r.error) throw new Error("Could not load your recruitment records.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const agency = visible.has("candidates") || visible.has("clients")
      ? (await supabaseAdmin.from("hr_agencies").select("owner_user_id,auto_screen_system,auto_screen_ai").eq("partner_id", scope.partnerId).maybeSingle()).data
      : null;
    /* eslint-disable @typescript-eslint/no-explicit-any */
    return {
      clients: (visible.has("clients") ? clients.data ?? [] : []) as any[], jobs: (visible.has("jobs") ? jobs.data ?? [] : []) as any[], candidates: (visible.has("candidates") ? candidates.data ?? [] : []) as any[],
      employees: (visible.has("employees") ? employees.data ?? [] : []) as any[], forms: (visible.has("forms") ? forms.data ?? [] : []) as any[],
      responses: (visible.has("responses") ? responses.data ?? [] : []) as { id: string; form_id: string; answers: Record<string, string>; created_at: string }[],
      appointments: appointments.data ?? [],
      applicationUpdates: (data.feature === "candidates" || data.feature === "records" ? applicationUpdates.data ?? [] : []) as ApplicationUpdateRecord[],
      screening: { system: agency?.auto_screen_system ?? true, ai: agency?.auto_screen_ai ?? false, owner: !!agency && agency.owner_user_id === context.userId, agency: !!agency },
    } as { screening: { system: boolean; ai: boolean; owner: boolean; agency: boolean }; clients: Rec[]; jobs: Rec[]; candidates: Rec[]; employees: Rec[]; forms: Rec[]; responses: { id: string; form_id: string; answers: Record<string, string>; created_at: string }[]; appointments: { id: string; candidate_id: string; kind: string; scheduled_at: string; outcome: string; location: string | null; notes: string | null; client_id: string | null; member_id: string | null }[]; applicationUpdates: ApplicationUpdateRecord[] };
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
    const scope = await partner(sb, context.userId, entityFeatures[data.entity]);
    const db = scope.db;
    const pid = scope.partnerId;
    const { id, ...v } = data.values;
    const row: Record<string, unknown> = { ...v, partner_id: pid };
    if (data.entity === "forms" && !id) row["slug"] = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
    const tb = db.from(tables[data.entity] as never);
    const r = id ? await tb.update(row as never).eq("id", id).eq("partner_id", pid).select("id").single() : await tb.insert(row as never).select("id").single();
    if (r.error) throw new Error("Could not save. Please check the details and try again.");
    return { id: (r.data as { id: string }).id };
  });

export const deleteRecruit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ entity: z.enum(["clients", "jobs", "candidates", "employees", "forms", "responses"]), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const feature = data.entity === "responses" ? "forms" : entityFeatures[data.entity];
    const scope = await partner(sb, context.userId, feature);
    const db = scope.db;
    const pid = scope.partnerId;
    const t = data.entity === "responses" ? "recruit_form_responses" : tables[data.entity];
    const r = await db.from(t as never).delete().eq("id", data.id).eq("partner_id", pid);
    if (r.error) throw new Error("Could not delete this record.");
    return { ok: true };
  });

/** Moves a candidate to "Placed" and creates their employee record in one step. */
export const hireCandidate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), start_date: z.string().max(10).optional(), pay_rate: z.coerce.number().min(0).optional(), bill_rate: z.coerce.number().min(0).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const scope = await partner(sb, context.userId, "candidates");
    const db = scope.db;
    const pid = scope.partnerId;
    const c = await db.from("recruit_candidates").select("*").eq("id", data.id).eq("partner_id", pid).maybeSingle();
    if (!c.data) throw new Error("Candidate not found.");
    const job = c.data.job_id ? (await db.from("recruit_jobs").select("title,client_id").eq("id", c.data.job_id).eq("partner_id", pid).maybeSingle()).data : null;
    const e = await db.from("recruit_employees").insert({ partner_id: pid, candidate_id: c.data.id, job_id: c.data.job_id, client_id: job?.client_id ?? null, name: c.data.name, email: c.data.email, phone: c.data.phone, role: job?.title ?? null, start_date: data.start_date || new Date().toISOString().slice(0, 10), pay_rate: data.pay_rate ?? null, bill_rate: data.bill_rate ?? null });
    if (e.error) throw new Error("Could not create the employee record.");
    await db.from("recruit_candidates").update({ stage: "placed" }).eq("id", c.data.id).eq("partner_id", pid);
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
    const files: Record<string, File[]> = {};
    for (const [k, v] of d.entries()) {
      if (!k.startsWith("file:") || !(v instanceof File) || v.size === 0) continue;
      if (v.size > 10 * 1024 * 1024) throw new Error("Each file must be under 10 MB.");
      const fieldId = k.slice(5);
      if (!files[fieldId]) files[fieldId] = [];
      files[fieldId].push(v);
    }
    return { ...base, files };
  })
  .handler(async ({ data }) => {
    if (data.website) return { ok: true as const }; // honeypot
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const f = await db.from("recruit_forms").select("id,kind,fields,active,partner_id,job_id").eq("slug", data.slug).maybeSingle();
    if (!f.data || !f.data.active) return { ok: false as const, error: "This form is no longer accepting responses." };
    const fields = f.data.fields as FormField[];
    for (const x of fields) {
      if (x.type !== "file") continue;
      const incoming = data.files[x.id] ?? [];
      if (isPhotoUploadField(x)) {
        const count = photoUploadCount(x);
        if ((x.required || incoming.length > 0) && incoming.length !== count) return { ok: false as const, error: `Upload exactly ${count} ${count === 1 ? "photo" : "photos"} for ${x.label}.` };
        if (incoming.some((file) => !isPhotoUploadMimeType(file.type))) return { ok: false as const, error: `${x.label} must be PNG, JPG or JPEG images.` };
      } else {
        if (incoming.length > 1) return { ok: false as const, error: `Upload one file for ${x.label}.` };
        if (incoming.some((file) => !UPLOAD_TYPES.includes(file.type))) return { ok: false as const, error: "Upload a PDF, Word document or supported image." };
      }
    }
    const fileFields = fields.filter((x) => x.type === "file" && (data.files[x.id]?.length ?? 0) > 0);
    const raw: Record<string, string> = { ...data.answers };
    for (const x of fields) if (x.type === "file") { const incoming = data.files[x.id] ?? []; if (incoming.length) raw[x.id] = incoming.map((file) => file.name).join(", "); else delete raw[x.id]; }
    const chk = checkAnswers(fields, raw);
    if (!chk.ok) return { ok: false as const, error: chk.error };
    const a = chk.answers;
    const uploaded: { field: FormField; path: string; name: string; file: File }[] = [];
    const cleanupSubmission = async (responseId?: string, candidateId?: string) => {
      if (candidateId) {
        const candidateDelete = await db.from("recruit_candidates").delete().eq("id", candidateId);
        if (candidateDelete.error) console.error("Could not roll back public form candidate.", candidateDelete.error.message);
      }
      if (responseId) {
        const responseDelete = await db.from("recruit_form_responses").delete().eq("id", responseId);
        if (responseDelete.error) console.error("Could not roll back public form response.", responseDelete.error.message);
      }
      if (uploaded.length) {
        const storageDelete = await db.storage.from("hr-documents").remove(uploaded.map((u) => u.path));
        if (storageDelete.error) console.error("Could not roll back public form uploads.", storageDelete.error.message);
      }
    };
    for (const x of fileFields) {
      const names: string[] = [];
      for (const file of data.files[x.id] ?? []) {
        const name = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 150) || "document";
        const path = `${f.data.partner_id}/forms/${crypto.randomUUID()}/${name}`;
        const up = await db.storage.from("hr-documents").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
        if (up.error) {
          console.error("Public form storage upload failed.", {
            fieldId: x.id,
            statusCode: up.error.statusCode,
            message: up.error.message,
          });
          await cleanupSubmission();
          return { ok: false as const, error: `Could not upload ${x.label}. Please try again.` };
        }
        uploaded.push({ field: x, path, name, file });
        names.push(name);
      }
      a[x.id] = `File: ${names.join(", ")}`;
    }
    const r = await db.from("recruit_form_responses").insert({ partner_id: f.data.partner_id, form_id: f.data.id, answers: a }).select("id").single();
    if (r.error || !r.data) {
      console.error("Could not save public form response.", r.error?.message ?? "No response row returned.");
      await cleanupSubmission();
      return { ok: false as const, error: "Could not send your response. Please try again." };
    }
    if (f.data.kind === "application" && a["name"]) {
      const extra = Object.entries(a).filter(([k]) => !["name", "email", "phone", "skills", "experience", ...profileKeys].includes(k)).map(([k, v]) => `${k}: ${v}`).join("\n");
      const profile = profileFromAnswers(a);
      // System auto-screening: an applicant who did not pick a job type is grouped by the vacancy or skills they gave.
      if (!profile.job_category) {
        const [ag, job] = await Promise.all([db.from("hr_agencies").select("auto_screen_system").eq("partner_id", f.data.partner_id).maybeSingle(), f.data.job_id ? db.from("recruit_jobs").select("title,category").eq("id", f.data.job_id).maybeSingle() : Promise.resolve({ data: null })]);
        if (ag.data?.auto_screen_system ?? true) profile.job_category = job.data?.category || inferCategory(job.data?.title) || inferCategory(a["skills"]);
      }
      const c = await db.from("recruit_candidates").insert({ partner_id: f.data.partner_id, job_id: f.data.job_id, name: a["name"], email: a["email"] ?? null, phone: a["phone"] ?? null, skills: a["skills"] ?? null, experience: a["experience"] ?? null, source: "Online form", notes: extra || null, response_id: r.data.id, ...profile }).select("id").single();
      if (c.error || !c.data) {
        console.error("Could not create candidate from public form.", c.error?.message ?? "No candidate row returned.");
        await cleanupSubmission(r.data.id);
        return { ok: false as const, error: "Could not save your application. Please try again." };
      }
      if (uploaded.length) {
        const owner = await db.from("hr_agencies").select("owner_user_id").eq("partner_id", f.data.partner_id).maybeSingle();
        if (owner.error || !owner.data) {
          console.error("Could not find owner for public form uploads.", owner.error?.message ?? "No agency owner found.");
          await cleanupSubmission(r.data.id, c.data.id);
          return { ok: false as const, error: "Could not save your application files. Please try again." };
        }
        const documentInsert = await db.from("hr_documents").insert(uploaded.map((u) => ({ partner_id: f.data!.partner_id, entity: "candidates", record_id: c.data!.id, category: /photo|picture|headshot/i.test(u.field.id + u.field.label) && u.file.type.startsWith("image/") ? "Photo" : /cv|resume/i.test(u.field.id + u.field.label) ? "CV" : u.field.label.slice(0, 80), name: u.name, path: u.path, mime_type: u.file.type, size_bytes: u.file.size, uploaded_by: owner.data!.owner_user_id })));
        if (documentInsert.error) {
          console.error("Could not save public form upload records.", documentInsert.error.message);
          await cleanupSubmission(r.data.id, c.data.id);
          return { ok: false as const, error: "Could not save your application files. Please try again." };
        }
      }
    }
    if (f.data.kind === "client" && (a["company"] || a["name"])) {
      const notes = [a["role_needed"] && `Needs: ${a["role_needed"]}`, a["headcount"] && `Headcount: ${a["headcount"]}`, a["details"]].filter(Boolean).join("\n");
      const client = await db.from("recruit_clients").insert({ partner_id: f.data.partner_id, name: a["company"] || a["name"]!, contact_name: a["name"] ?? null, email: a["email"] ?? null, phone: a["phone"] ?? null, status: "lead", notes: notes || null });
      if (client.error) {
        console.error("Could not create client from public form.", client.error.message);
        await cleanupSubmission(r.data.id);
        return { ok: false as const, error: "Could not save your response. Please try again." };
      }
    }
    return { ok: true as const, ...(f.data.kind === "application" && a["name"] ? { screen: r.data.id as string } : {}) };
  });

async function applicationUpdateTokenHash(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const createApplicationUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      candidate_id: z.string().uuid(),
      field_ids: z.array(z.string().regex(/^[a-z0-9_]{1,40}$/)).min(1).max(40),
      instructions: z.string().trim().min(5).max(2000),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const scope = await partner(context.supabase, context.userId, "candidates");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const candidate = await db
      .from("recruit_candidates")
      .select("id,response_id")
      .eq("id", data.candidate_id)
      .eq("partner_id", scope.partnerId)
      .maybeSingle();
    if (candidate.error) throw new Error("Could not load the candidate's application.");
    if (!candidate.data?.response_id) throw new Error("This candidate has no submitted application to update.");

    const response = await db
      .from("recruit_form_responses")
      .select("id,form_id")
      .eq("id", candidate.data.response_id)
      .eq("partner_id", scope.partnerId)
      .maybeSingle();
    if (response.error || !response.data) throw new Error("The submitted application is no longer available.");

    const form = await db
      .from("recruit_forms")
      .select("kind,fields")
      .eq("id", response.data.form_id)
      .eq("partner_id", scope.partnerId)
      .maybeSingle();
    if (form.error || !form.data || form.data.kind !== "application") {
      throw new Error("Only submitted job applications can be sent for an update.");
    }

    const fields = z.array(formFieldSchema).parse(form.data.fields);
    const selected = [...new Set(data.field_ids)];
    if (selected.length !== data.field_ids.length || selected.some((id) => !fields.some((field) => field.id === id))) {
      throw new Error("Choose questions from this applicant's original form.");
    }

    const token = crypto.randomUUID();
    const tokenHash = await applicationUpdateTokenHash(token);
    const issued = await db.rpc("issue_recruit_application_update", {
      _partner_id: scope.partnerId,
      _candidate_id: candidate.data.id,
      _response_id: response.data.id,
      _token_hash: tokenHash,
      _requested_fields: selected,
      _instructions: data.instructions,
      _created_by: context.userId,
    });
    if (issued.error || !issued.data) {
      console.error("Could not issue candidate application update.", issued.error?.message ?? "No update id returned.");
      throw new Error("Could not create the application update link.");
    }
    const update = await db
      .from("recruit_application_updates")
      .select("expires_at")
      .eq("id", issued.data)
      .eq("partner_id", scope.partnerId)
      .single();
    if (update.error || !update.data) throw new Error("The update link was created but its expiry could not be loaded.");
    return { token, expires_at: update.data.expires_at };
  });

export const getPublicApplicationUpdate = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ token: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const tokenHash = await applicationUpdateTokenHash(data.token);
    const request = await db
      .from("recruit_application_updates")
      .select("partner_id,candidate_id,response_id,requested_fields,instructions,status,expires_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    if (request.error) throw new Error("Could not load this application update.");
    if (
      !request.data ||
      request.data.status !== "pending" ||
      new Date(request.data.expires_at).getTime() <= Date.now()
    ) return null;

    const [candidate, response] = await Promise.all([
      db
        .from("recruit_candidates")
        .select("name")
        .eq("id", request.data.candidate_id)
        .eq("partner_id", request.data.partner_id)
        .eq("response_id", request.data.response_id)
        .maybeSingle(),
      db
        .from("recruit_form_responses")
        .select("form_id,answers")
        .eq("id", request.data.response_id)
        .eq("partner_id", request.data.partner_id)
        .maybeSingle(),
    ]);
    if (candidate.error || response.error) throw new Error("Could not load the linked application.");
    if (!candidate.data || !response.data) return null;

    const form = await db
      .from("recruit_forms")
      .select("title,kind,fields")
      .eq("id", response.data.form_id)
      .eq("partner_id", request.data.partner_id)
      .maybeSingle();
    if (form.error) throw new Error("Could not load the application questions.");
    if (!form.data || form.data.kind !== "application") return null;

    const requestedIds = z.array(z.string()).safeParse(request.data.requested_fields);
    const allFields = z.array(formFieldSchema).parse(form.data.fields);
    if (!requestedIds.success) return null;
    const fields = allFields.filter((field) => requestedIds.data.includes(field.id));
    if (!fields.length || fields.length !== requestedIds.data.length) return null;
    const answers = z.record(z.string(), z.string()).parse(response.data.answers);
    const partner = await db.from("partners").select("name").eq("id", request.data.partner_id).maybeSingle();
    if (partner.error) throw new Error("Could not load the agency name.");
    return {
      title: form.data.title,
      candidate_name: candidate.data.name,
      agency_name: partner.data?.name ?? "",
      instructions: request.data.instructions,
      expires_at: request.data.expires_at,
      fields,
      answers: Object.fromEntries(fields.map((field) => [field.id, answers[field.id] ?? ""])),
    };
  });

export const submitApplicationUpdate = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error("Invalid application update.");
    const payload = z.object({
      token: z.string().uuid(),
      answers: z.record(z.string().max(40), z.string().max(4000)),
      website: z.string().max(200).optional(),
    }).parse(JSON.parse(String(d.get("payload") ?? "{}")));
    const files: Record<string, File[]> = {};
    for (const [key, value] of d.entries()) {
      if (!key.startsWith("file:") || !(value instanceof File) || value.size === 0) continue;
      if (value.size > 10 * 1024 * 1024) throw new Error("Each file must be under 10 MB.");
      const fieldId = key.slice(5);
      files[fieldId] ??= [];
      files[fieldId].push(value);
    }
    return { ...payload, files };
  })
  .handler(async ({ data }) => {
    if (data.website) return { ok: true as const };
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const tokenHash = await applicationUpdateTokenHash(data.token);
    const request = await db
      .from("recruit_application_updates")
      .select("partner_id,candidate_id,response_id,requested_fields,instructions,status,expires_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    if (request.error) throw new Error("Could not check the update link.");
    if (
      !request.data ||
      request.data.status !== "pending" ||
      new Date(request.data.expires_at).getTime() <= Date.now()
    ) return { ok: false as const, error: "This update link has expired or has already been used." };

    const [candidate, response] = await Promise.all([
      db
        .from("recruit_candidates")
        .select("id")
        .eq("id", request.data.candidate_id)
        .eq("partner_id", request.data.partner_id)
        .eq("response_id", request.data.response_id)
        .maybeSingle(),
      db
        .from("recruit_form_responses")
        .select("form_id,answers")
        .eq("id", request.data.response_id)
        .eq("partner_id", request.data.partner_id)
        .maybeSingle(),
    ]);
    if (candidate.error || response.error) throw new Error("Could not load the linked application.");
    if (!candidate.data || !response.data) return { ok: false as const, error: "The linked application is no longer available." };

    const form = await db
      .from("recruit_forms")
      .select("kind,fields")
      .eq("id", response.data.form_id)
      .eq("partner_id", request.data.partner_id)
      .maybeSingle();
    if (form.error) throw new Error("Could not load the application questions.");
    if (!form.data || form.data.kind !== "application") return { ok: false as const, error: "The linked application is no longer available." };

    const requestedIds = z.array(z.string()).safeParse(request.data.requested_fields);
    const allFields = z.array(formFieldSchema).parse(form.data.fields);
    if (!requestedIds.success) return { ok: false as const, error: "This update link is invalid." };
    const requested = allFields.filter((field) => requestedIds.data.includes(field.id));
    if (!requested.length || requested.length !== requestedIds.data.length) {
      return { ok: false as const, error: "This update link is invalid." };
    }
    const textIds = new Set(requested.filter((field) => field.type !== "file").map((field) => field.id));
    if (Object.keys(data.answers).some((fieldId) => !textIds.has(fieldId))) {
      return { ok: false as const, error: "Only the requested questions can be updated." };
    }
    const fileFields = requested.filter((field) => field.type === "file");
    if (Object.keys(data.files).some((fieldId) => !fileFields.some((field) => field.id === fieldId))) {
      return { ok: false as const, error: "Only the requested uploads can be updated." };
    }

    for (const field of fileFields) {
      const incoming = data.files[field.id] ?? [];
      if (isPhotoUploadField(field)) {
        const count = photoUploadCount(field);
        if (incoming.length !== count) return { ok: false as const, error: `Upload exactly ${count} ${count === 1 ? "photo" : "photos"} for ${field.label}.` };
        if (incoming.some((file) => !isPhotoUploadMimeType(file.type))) return { ok: false as const, error: `${field.label} must be PNG, JPG or JPEG images.` };
      } else {
        if (incoming.length !== 1) return { ok: false as const, error: `Choose one replacement file for ${field.label}.` };
        if (incoming.some((file) => !UPLOAD_TYPES.includes(file.type))) return { ok: false as const, error: "Upload a PDF, Word document or supported image." };
      }
    }

    const raw: Record<string, string> = { ...data.answers };
    for (const field of fileFields) raw[field.id] = "File: replacement";
    const checked = checkAnswers(requested, raw);
    if (!checked.ok) return { ok: false as const, error: checked.error };

    const uploaded: { field: FormField; file: File; name: string; path: string }[] = [];
    let documentsSaved = false;
    const bucket = db.storage.from("hr-documents");
    const cleanup = async () => {
      if (documentsSaved && uploaded.length) {
        const removed = await db
          .from("hr_documents")
          .delete()
          .eq("partner_id", request.data!.partner_id)
          .in("path", uploaded.map((item) => item.path));
        if (removed.error) console.error("Could not remove failed application update documents.", removed.error.message);
      }
      if (uploaded.length) {
        const removed = await bucket.remove(uploaded.map((item) => item.path));
        if (removed.error) console.error("Could not remove failed application update uploads.", removed.error.message);
      }
    };
    const fileAnswers: Record<string, string> = {};
    for (const field of fileFields) {
      const names: string[] = [];
      for (const file of data.files[field.id] ?? []) {
        const safeOriginal = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 120) || "document";
        const dot = safeOriginal.lastIndexOf(".");
        const stem = dot > 0 ? safeOriginal.slice(0, dot) : safeOriginal;
        const extension = dot > 0 ? safeOriginal.slice(dot) : "";
        const name = `${stem.slice(0, 95)}-updated-${crypto.randomUUID().slice(0, 8)}${extension}`;
        const path = `${request.data.partner_id}/forms/${crypto.randomUUID()}/${name}`;
        const upload = await bucket.upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
        if (upload.error) {
          console.error("Application update file upload failed.", upload.error.message);
          await cleanup();
          return { ok: false as const, error: `Could not upload ${field.label}. Please try again.` };
        }
        uploaded.push({ field, file, name, path });
        names.push(name);
      }
      fileAnswers[field.id] = `File: ${names.join(", ")}`;
    }

    if (uploaded.length) {
      const owner = await db
        .from("hr_agencies")
        .select("owner_user_id")
        .eq("partner_id", request.data.partner_id)
        .maybeSingle();
      if (owner.error || !owner.data) {
        console.error("Could not find agency owner for application update uploads.", owner.error?.message ?? "No agency owner found.");
        await cleanup();
        return { ok: false as const, error: "Could not save your updated files. Please try again." };
      }
      const documents = await db.from("hr_documents").insert(uploaded.map((item) => ({
        partner_id: request.data!.partner_id,
        entity: "candidates",
        record_id: request.data!.candidate_id,
        category: /photo|picture|headshot/i.test(item.field.id + item.field.label) && item.file.type.startsWith("image/")
          ? "Photo"
          : /cv|resume/i.test(item.field.id + item.field.label)
            ? "CV"
            : item.field.label.slice(0, 80),
        name: item.name,
        path: item.path,
        mime_type: item.file.type,
        size_bytes: item.file.size,
        uploaded_by: owner.data!.owner_user_id,
      })));
      if (documents.error) {
        console.error("Could not save application update document records.", documents.error.message);
        await cleanup();
        return { ok: false as const, error: "Could not save your updated files. Please try again." };
      }
      documentsSaved = true;
    }

    const answers: Record<string, string> = {};
    for (const field of requested) {
      answers[field.id] = field.type === "file"
        ? fileAnswers[field.id] ?? ""
        : checked.answers[field.id] ?? "";
    }
    const currentAnswers = z.record(z.string(), z.string()).parse(response.data.answers);
    const mergedAnswers = { ...currentAnswers, ...answers };
    const candidateChanges: Record<string, string | number | null> = {};
    for (const key of ["name", "email", "phone", "skills", "experience"]) {
      if (requestedIds.data.includes(key)) candidateChanges[key] = mergedAnswers[key] ?? "";
    }
    const profile = profileFromAnswers(mergedAnswers);
    for (const key of profileKeys) {
      if (requestedIds.data.includes(key)) candidateChanges[key] = profile[key];
    }

    const completed = await db.rpc("complete_recruit_application_update", {
      _token_hash: tokenHash,
      _answers: answers,
      _candidate_changes: candidateChanges,
    });
    if (completed.error || !completed.data) {
      console.error("Could not complete applicant application update.", completed.error?.message ?? "No candidate id returned.");
      await cleanup();
      return { ok: false as const, error: "Could not save your updates. Please refresh the link and try again." };
    }
    return { ok: true as const };
  });
