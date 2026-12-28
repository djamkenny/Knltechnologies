import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { publicProfile } from "@/lib/recruit";

const uuid = z.string().uuid();
const token = z.string().regex(/^[a-f0-9]{32}$/);
const scope = async (userId: string) => (await import("./hr-operations.server")).operationsScope(userId, "candidates");

/** Photos, CVs and other files of every candidate, as short-lived links that open inside the workspace. */
export const getCandidateFiles = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const s = await scope(context.userId);
  const docs = await s.db.from("hr_documents").select("id,record_id,name,category,mime_type,path").eq("partner_id", s.partnerId).eq("entity", "candidates").order("created_at", { ascending: false }).limit(2000);
  if (docs.error) throw new Error("Could not load candidate files.");
  const rows = docs.data ?? [];
  if (!rows.length) return [];
  const signed = await s.db.storage.from("hr-documents").createSignedUrls(rows.map((d) => d.path), 3600);
  if (signed.error) throw new Error("Could not prepare candidate files.");
  const urls = new Map((signed.data ?? []).map((x) => [x.path, x.signedUrl]));
  return rows.flatMap((d) => { const url = urls.get(d.path); return url ? [{ id: d.id, candidate_id: d.record_id, name: d.name, category: d.category, mime_type: d.mime_type ?? "", url }] : []; });
});

export const setCandidateStage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: uuid, stage: z.enum(["new", "shortlisted", "interview", "rejected"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await scope(context.userId);
    const r = await s.db.from("recruit_candidates").update({ stage: data.stage }).eq("id", data.id).eq("partner_id", s.partnerId).select("id").maybeSingle();
    if (r.error || !r.data) throw new Error("Could not update this candidate.");
    return { ok: true };
  });

/** Scores a small batch of applicants; the page calls it repeatedly and shows progress. */
export const screenCandidates = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ ids: z.array(uuid).min(1).max(6) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await scope(context.userId);
    const { agencyAddons } = await import("./hr-addons.server");
    if (!(await agencyAddons(s.partnerId)).ai_screening) throw new Error("AI screening is a paid add-on. Your agency owner can activate it under Add-ons.");
    return (await import("./hr-shortlist.server")).screenCandidateIds(s.db, s.partnerId, data.ids);
  });

/** Moves the best-scored new applicants into the Shortlisted list. */
export const shortlistTop = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ job_id: uuid.nullable(), top: z.number().int().min(1).max(50) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await scope(context.userId);
    let q = s.db.from("recruit_candidates").select("id").eq("partner_id", s.partnerId).eq("stage", "new").not("ai_score", "is", null);
    if (data.job_id) q = q.eq("job_id", data.job_id);
    const best = await q.order("ai_score", { ascending: false }).limit(data.top);
    if (best.error) throw new Error("Could not read the AI scores.");
    const ids = (best.data ?? []).map((c) => c.id);
    if (ids.length) { const u = await s.db.from("recruit_candidates").update({ stage: "shortlisted" }).eq("partner_id", s.partnerId).in("id", ids); if (u.error) throw new Error("Could not shortlist these applicants."); }
    return { shortlisted: ids.length };
  });

export const createShortlist = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ title: z.string().trim().min(1, "Add a title for the employer.").max(150), candidate_ids: z.array(uuid).min(1).max(20), client_id: uuid.nullable(), job_id: uuid.nullable(), note: z.string().trim().max(1000), customer_slug: z.string().max(60).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).nullable().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await scope(context.userId);
    const ids = [...new Set(data.candidate_ids)];
    const own = await s.db.from("recruit_candidates").select("id").eq("partner_id", s.partnerId).in("id", ids);
    if (own.error || (own.data ?? []).length !== ids.length) throw new Error("Choose candidates from your own agency.");
    if (data.client_id) await (await import("./hr-operations.server")).assertAgencyRecord(s, "clients", data.client_id);
    if (data.job_id && !(await s.db.from("recruit_jobs").select("id").eq("id", data.job_id).eq("partner_id", s.partnerId).maybeSingle()).data) throw new Error("Job not found in your agency.");
    const tk = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const r = await s.db.from("hr_shortlists").insert({ partner_id: s.partnerId, token: tk, title: data.title, client_id: data.client_id, job_id: data.job_id, candidate_ids: ids, note: data.note || null, customer_slug: data.customer_slug ?? null, created_by: context.userId, expires_at: new Date(Date.now() + 30 * 864e5).toISOString() });
    if (r.error) throw new Error("Could not create the employer link.");
    return { token: tk, customer_slug: data.customer_slug ?? null };
  });

export const listShortlists = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const s = await scope(context.userId);
  const [lists, decisions] = await Promise.all([
    s.db.from("hr_shortlists").select("id,token,title,client_id,customer_slug,candidate_ids,expires_at,created_at").eq("partner_id", s.partnerId).order("created_at", { ascending: false }).limit(100),
    s.db.from("hr_shortlist_decisions").select("shortlist_id,candidate_id,decision,note,updated_at").eq("partner_id", s.partnerId).limit(2000),
  ]);
  if (lists.error || decisions.error) throw new Error("Could not load what you sent to employers.");
  return (lists.data ?? []).map((l) => ({ ...l, decisions: (decisions.data ?? []).filter((d) => d.shortlist_id === l.id) }));
});

export const deleteShortlist = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await scope(context.userId);
    const r = await s.db.from("hr_shortlists").delete().eq("id", data.id).eq("partner_id", s.partnerId);
    if (r.error) throw new Error("Could not stop sharing this link.");
    return { ok: true };
  });

async function sharedList(tk: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const l = (await db.from("hr_shortlists").select("*").eq("token", tk).maybeSingle()).data;
  if (!l || new Date(l.expires_at).getTime() < Date.now()) return null;
  const agency = (await db.from("hr_agencies").select("active,brand_name,brand_tagline,brand_color,brand_logo").eq("partner_id", l.partner_id).maybeSingle()).data;
  return agency?.active ? { db, l, agency } : null;
}

/** The employer's view of a shared shortlist. Public by private link: profiles only, never contact details or documents. */
export const getSharedShortlist = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ token }).parse(d))
  .handler(async ({ data }) => {
    const x = await sharedList(data.token);
    if (!x) return null;
    const { db, l, agency } = x;
    const [cands, photos, decisions, partner, job] = await Promise.all([
      db.from("recruit_candidates").select("id,name,age,hometown,marital_status,children,years_experience,accommodation,skills,experience").eq("partner_id", l.partner_id).in("id", l.candidate_ids),
      db.from("hr_documents").select("record_id,path").eq("partner_id", l.partner_id).eq("entity", "candidates").eq("category", "Photo").in("record_id", l.candidate_ids).order("created_at", { ascending: false }),
      db.from("hr_shortlist_decisions").select("candidate_id,decision,note").eq("shortlist_id", l.id),
      db.from("partners").select("name").eq("id", l.partner_id).maybeSingle(),
      l.job_id ? db.from("recruit_jobs").select("title").eq("id", l.job_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const paths = (photos.data ?? []).map((p) => p.path);
    const signed = paths.length ? await db.storage.from("hr-documents").createSignedUrls(paths, 3600) : { data: [] };
    const url = (id: string) => { const p = (photos.data ?? []).find((d) => d.record_id === id)?.path; return (signed.data ?? []).find((u) => u.path === p)?.signedUrl ?? null; };
    return {
      title: l.title, note: l.note, job: (job.data as { title?: string } | null)?.title ?? null,
      agency: { name: agency.brand_name || (partner.data as { name?: string } | null)?.name || "Recruitment agency", tagline: agency.brand_tagline, color: agency.brand_color, logo: agency.brand_logo },
      candidates: l.candidate_ids.flatMap((id: string) => { const c = (cands.data ?? []).find((r) => r.id === id); return c ? [{ ...publicProfile(c), photo: url(id) }] : []; }),
      decisions: (decisions.data ?? []) as { candidate_id: string; decision: "interview" | "approve" | "decline"; note: string | null }[],
    };
  });

export const respondSharedShortlist = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token, candidate_id: uuid, decision: z.enum(["interview", "approve", "decline"]), note: z.string().trim().max(500) }).parse(d))
  .handler(async ({ data }) => {
    const x = await sharedList(data.token);
    if (!x || !x.l.candidate_ids.includes(data.candidate_id)) return { ok: false as const, error: "This link is no longer available." };
    const r = await x.db.from("hr_shortlist_decisions").upsert({ shortlist_id: x.l.id, partner_id: x.l.partner_id, candidate_id: data.candidate_id, decision: data.decision, note: data.note || null, updated_at: new Date().toISOString() }, { onConflict: "shortlist_id,candidate_id" });
    return r.error ? { ok: false as const, error: "Could not send your answer. Please try again." } : { ok: true as const };
  });


const ownerOnly = "Only the agency owner can change the screening guide.";
/** The agency's own screening standard: written rules plus uploaded guide documents the AI follows. */
export const getScreeningGuide = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const s = await scope(context.userId);
  const [agency, docs] = await Promise.all([
    s.db.from("hr_agencies").select("screening_rules").eq("partner_id", s.partnerId).maybeSingle(),
    s.db.from("hr_screening_guides").select("id,name,mime_type,size_bytes,created_at").eq("partner_id", s.partnerId).order("created_at"),
  ]);
  if (agency.error || docs.error) throw new Error("Could not load the screening guide.");
  return { owner: s.owner, rules: agency.data?.screening_rules ?? "", documents: docs.data ?? [] };
});

export const saveScreeningRules = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ rules: z.string().trim().max(6000, "Keep the written rules under 6,000 characters.") }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await scope(context.userId);
    if (!s.owner) throw new Error(ownerOnly);
    const r = await s.db.from("hr_agencies").update({ screening_rules: data.rules || null }).eq("partner_id", s.partnerId);
    if (r.error) throw new Error("Could not save the screening rules.");
    return { ok: true };
  });

export const uploadScreeningGuide = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error("Choose a document.");
    const file = d.get("file");
    if (!(file instanceof File) || file.size === 0) throw new Error("Choose a document.");
    if (file.size > 4 * 1024 * 1024) throw new Error("Choose a file under 4 MB.");
    if (!["application/pdf", "text/plain"].includes(file.type)) throw new Error("Use a PDF or a plain text (.txt) file. Paste Word documents into the written rules.");
    return { file };
  })
  .handler(async ({ data, context }) => {
    const s = await scope(context.userId);
    if (!s.owner) throw new Error(ownerOnly);
    const count = await s.db.from("hr_screening_guides").select("id", { count: "exact", head: true }).eq("partner_id", s.partnerId);
    if ((count.count ?? 0) >= 5) throw new Error("You can keep up to 5 screening documents. Remove one first.");
    const name = data.file.name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 150);
    const path = `${s.partnerId}/screening/${crypto.randomUUID()}/${name}`;
    const bucket = s.db.storage.from("hr-documents");
    const up = await bucket.upload(path, await data.file.arrayBuffer(), { contentType: data.file.type, upsert: false });
    if (up.error) throw new Error("Document upload failed.");
    const r = await s.db.from("hr_screening_guides").insert({ partner_id: s.partnerId, name, path, mime_type: data.file.type, size_bytes: data.file.size, uploaded_by: context.userId });
    if (r.error) { await bucket.remove([path]); throw new Error("Could not save the screening document."); }
    return { ok: true };
  });

export const deleteScreeningGuide = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await scope(context.userId);
    if (!s.owner) throw new Error(ownerOnly);
    const d = await s.db.from("hr_screening_guides").select("path").eq("id", data.id).eq("partner_id", s.partnerId).maybeSingle();
    if (!d.data) throw new Error("Document not found.");
    await s.db.storage.from("hr-documents").remove([d.data.path]);
    const r = await s.db.from("hr_screening_guides").delete().eq("id", data.id).eq("partner_id", s.partnerId);
    if (r.error) throw new Error("Could not remove the document.");
    return { ok: true };
  });
