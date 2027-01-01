import { z } from "zod";
import { inferCategory, jobCategories } from "./hr-matching";

export const candidateStages = [
  { key: "new", label: "New" }, { key: "shortlisted", label: "Shortlisted" }, { key: "screening", label: "Screening" }, { key: "interview", label: "Interview" },
  { key: "offer", label: "Offer" }, { key: "placed", label: "Hired" }, { key: "rejected", label: "Not suitable" },
] as const;
export const candidateRecordGroups = [
  { key: "all", label: "All applications" },
  { key: "walk_ins", label: "Walk-ins" },
  { key: "domestic", label: "Domestic" },
  { key: "professional", label: "Professional" },
  { key: "unclassified", label: "Unclassified" },
  { key: "interviews", label: "Sent to interview" },
] as const;
export type CandidateRecordGroup = (typeof candidateRecordGroups)[number]["key"];
export type CandidateClassification = Exclude<CandidateRecordGroup, "all" | "walk_ins" | "interviews">;
const domesticCategories = new Set(["housekeeper", "caregiver nanny", "cleaner", "cook", "gardener"]);
const professionalCategories = new Set(["sales", "office admin", "hospitality", "construction"]);

function normalizedCategory(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function classifyCandidateCategory(category: string | null | undefined): CandidateClassification {
  const normalized = normalizedCategory(category ?? "");
  if (domesticCategories.has(normalized)) return "domestic";
  if (professionalCategories.has(normalized)) return "professional";
  return "unclassified";
}

export function classifyApplicationCandidate({
  candidateCategory,
  applicationCategory,
  jobCategory,
  jobTitle,
}: {
  candidateCategory?: string | null;
  applicationCategory?: string | null;
  jobCategory?: string | null;
  jobTitle?: string | null;
}): CandidateClassification {
  const category =
    candidateCategory?.trim() ||
    applicationCategory?.trim() ||
    jobCategory?.trim() ||
    inferCategory(jobTitle);
  return classifyCandidateCategory(category);
}

const attendedAppointmentOutcomes = new Set(["attended", "passed", "not_suitable", "hired"]);
export function appointmentWasAttended(outcome: string | null | undefined) {
  return attendedAppointmentOutcomes.has(outcome ?? "");
}

export function candidateWasSentToInterview(stage: string | null | undefined, eventKinds: string[]) {
  return ["interview", "offer", "placed"].includes(stage ?? "") || eventKinds.includes("employer_interview");
}
export const jobStatuses = ["open", "on_hold", "filled", "closed"] as const;
export const jobTypes = ["full_time", "part_time", "contract", "temporary", "internship"] as const;
export const formKinds = [
  { key: "application", label: "Job application", hint: "Applicants become candidates automatically" },
  { key: "client", label: "Client request", hint: "Companies request staff; they appear as client leads" },
  { key: "general", label: "General form", hint: "Onboarding, feedback, timesheets and more" },
] as const;
export const fieldTypes = ["text", "email", "phone", "textarea", "number", "date", "select", "file"] as const;
export const label = (v: string) => v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

const t = (n: number) => z.string().trim().max(n);
const opt = (n: number) => t(n).optional().nullable().transform((v) => (v ? v : null));
const id = z.string().uuid().optional().nullable().transform((v) => v ?? null);

export const clientSchema = z.object({ id: z.string().uuid().optional(), name: t(150).min(1, "Add the company name"), contact_name: opt(120), email: opt(200), phone: opt(40), industry: opt(100), location: opt(150), requirements: opt(3000), status: z.enum(["lead", "active", "inactive"]).default("active"), notes: opt(2000) });
export const jobSchema = z.object({ id: z.string().uuid().optional(), client_id: id, title: t(150).min(1, "Add the job title"), location: opt(150), category: opt(80), job_type: z.enum(jobTypes).default("full_time"), openings: z.coerce.number().int().min(1).max(10000).default(1), salary: opt(100), description: opt(4000), status: z.enum(jobStatuses).default("open") });
export const candidateSchema = z.object({ id: z.string().uuid().optional(), job_id: id, name: t(150).min(1, "Add the candidate's name"), email: opt(200), phone: opt(40), skills: opt(1000), experience: opt(2000), source: opt(100), stage: z.enum(["new", "shortlisted", "screening", "interview", "offer", "placed", "rejected"]).default("new"), notes: opt(4000), job_category: opt(80), preferred_location: opt(150),
  age: z.coerce.number().int().min(14).max(100).optional().nullable(), hometown: opt(120), marital_status: opt(40), children: z.coerce.number().int().min(0).max(30).optional().nullable(), years_experience: z.coerce.number().min(0).max(80).optional().nullable(), accommodation: opt(40) });
export const employeeSchema = z.object({ id: z.string().uuid().optional(), candidate_id: id, client_id: id, job_id: id, name: t(150).min(1, "Add the employee's name"), role: opt(150), email: opt(200), phone: opt(40), start_date: opt(10), end_date: opt(10), pay_rate: z.coerce.number().min(0).max(1e9).optional().nullable(), bill_rate: z.coerce.number().min(0).max(1e9).optional().nullable(), status: z.enum(["active", "on_leave", "ended"]).default("active"), notes: opt(2000) });
export const formFieldSchema = z.object({ id: z.string().regex(/^[a-z0-9_]{1,40}$/), label: t(120).min(1), type: z.enum(fieldTypes), required: z.boolean().default(false), options: z.array(t(80)).max(30).optional() });
export const formSchema = z.object({ id: z.string().uuid().optional(), title: t(150).min(1, "Add a form title"), description: opt(1000), kind: z.enum(["application", "client", "general"]), job_id: id, active: z.boolean().default(true), fields: z.array(formFieldSchema).min(1).max(40) });
export type FormField = z.infer<typeof formFieldSchema>;
export const photoUploadMimeTypes = ["image/png", "image/jpeg"] as const;
export function isPhotoUploadField(field: Pick<FormField, "id" | "label" | "type">) {
  return field.type === "file" && /(?:photos?|pictures?|headshots?)/i.test(`${field.id} ${field.label}`);
}
export function photoUploadCount(field: Pick<FormField, "label">) {
  return /\b(?:two|2)\b/i.test(field.label) ? 2 : 1;
}
export function isPhotoUploadMimeType(type: string) {
  return (photoUploadMimeTypes as readonly string[]).includes(type);
}

export const formTemplates: Record<string, FormField[]> = {
  application: [
    { id: "name", label: "Full name", type: "text", required: true }, { id: "email", label: "Email", type: "email", required: true },
    { id: "phone", label: "Phone number", type: "phone", required: true },
    { id: "job_category", label: "Type of job you want", type: "select", required: true, options: [...jobCategories] }, { id: "preferred_location", label: "Preferred work location", type: "text", required: true },
    { id: "skills", label: "Key skills", type: "textarea", required: false },
    { id: "experience", label: "Work experience", type: "textarea", required: false }, { id: "cv", label: "Upload your CV", type: "file", required: false },
  ],
  client: [
    { id: "company", label: "Company name", type: "text", required: true }, { id: "name", label: "Your name", type: "text", required: true },
    { id: "email", label: "Email", type: "email", required: true }, { id: "phone", label: "Phone number", type: "phone", required: true },
    { id: "role_needed", label: "Role(s) you need", type: "text", required: true }, { id: "headcount", label: "How many people?", type: "number", required: false },
    { id: "details", label: "Details", type: "textarea", required: false },
  ],
  general: [{ id: "name", label: "Full name", type: "text", required: true }, { id: "email", label: "Email", type: "email", required: false }, { id: "message", label: "Message", type: "textarea", required: false }],
};

/** The lists agency staff sort candidates into; several stages can share one list. */
export const candidateLists = [
  { key: "all", label: "All applicants", stages: null },
  { key: "shortlisted", label: "Shortlisted", stages: ["shortlisted", "screening"] },
  { key: "interview", label: "In interview", stages: ["interview", "offer"] },
  { key: "selected", label: "Hired", stages: ["placed"] },
  { key: "rejected", label: "Rejected", stages: ["rejected"] },
] as const;
export type CandidateList = (typeof candidateLists)[number]["key"];
export function inList(list: CandidateList, stage: string | null | undefined) {
  const stages = candidateLists.find((l) => l.key === list)?.stages as readonly string[] | null | undefined;
  return !stages || stages.includes(stage || "new");
}

/** Optional quick-scan questions for domestic and skilled workers; their ids fill the candidate's profile card. */
export const profileFields: FormField[] = [
  { id: "photo", label: "Your photo", type: "file", required: false },
  { id: "age", label: "Age", type: "number", required: false },
  { id: "hometown", label: "Hometown", type: "text", required: false },
  { id: "marital_status", label: "Marital status", type: "select", required: false, options: ["Single", "Married", "Divorced", "Widowed"] },
  { id: "children", label: "Number of children", type: "number", required: false },
  { id: "years_experience", label: "Years of experience", type: "number", required: false },
  { id: "accommodation", label: "Live-in or live-out", type: "select", required: false, options: ["Live-in", "Live-out", "Either"] },
  { id: "job_category", label: "Type of job you want", type: "select", required: false, options: [...jobCategories] },
  { id: "preferred_location", label: "Preferred work location", type: "text", required: false },
];
export const profileKeys = ["age", "hometown", "marital_status", "children", "years_experience", "accommodation", "job_category", "preferred_location"] as const;
export function profileFromAnswers(a: Record<string, string>) {
  const num = (v: string | undefined, min: number, max: number, int: boolean) => { const n = Number(v); return v && Number.isFinite(n) && n >= min && n <= max ? (int ? Math.round(n) : n) : null; };
  const text = (v: string | undefined, n: number) => (v ? v.slice(0, n) : null);
  return { age: num(a["age"], 14, 100, true), hometown: text(a["hometown"], 120), marital_status: text(a["marital_status"], 40), children: num(a["children"], 0, 30, true), years_experience: num(a["years_experience"], 0, 80, false), accommodation: text(a["accommodation"], 40), job_category: text(a["job_category"], 80), preferred_location: text(a["preferred_location"], 150) };
}
type ProfileSource = { id: string; name: string; age?: number | null; hometown?: string | null; marital_status?: string | null; children?: number | null; years_experience?: number | null; accommodation?: string | null; skills?: string | null; experience?: string | null };
/** Short facts shown on a profile card, in reading order. */
export function profileFacts(c: Omit<ProfileSource, "id" | "name">): string[] {
  return [c.age != null && `${c.age} yrs`, c.hometown, c.marital_status, c.children != null && `${c.children} ${Number(c.children) === 1 ? "child" : "children"}`, c.years_experience != null && `${c.years_experience} yrs experience`, c.accommodation].filter((x): x is string => !!x);
}
/** What the AI may read about an applicant: skills, experience and other job answers; never identity or family details. */
export const hiddenFromAi = ["name", "email", "phone", "age", "hometown", "marital_status", "children", "photo"];
export function screeningText(c: { skills?: string | null; experience?: string | null; years_experience?: number | null }, answers: Record<string, string>) {
  const own = ["skills", "experience", "years_experience"];
  return [c.skills && `Skills: ${c.skills}`, c.experience && `Experience: ${c.experience}`, c.years_experience != null && `Years of experience: ${c.years_experience}`,
    ...Object.entries(answers).filter(([k, v]) => !hiddenFromAi.includes(k) && !own.includes(k) && !String(v).startsWith("File: ")).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`)].filter(Boolean).join("\n").slice(0, 6000);
}
/** What an employer may see on a shared shortlist: never phone, email, notes or documents. */
export function publicProfile(c: ProfileSource) {
  return { id: c.id, name: c.name, age: c.age ?? null, hometown: c.hometown ?? null, marital_status: c.marital_status ?? null, children: c.children ?? null, years_experience: c.years_experience ?? null, accommodation: c.accommodation ?? null, skills: c.skills ?? null, experience: c.experience ?? null };
}
/** WhatsApp text an agency sends to an employer with the shortlist link. */
export function shortlistMessage(o: { agency: string; title: string; contact?: string | null; link: string; candidates: ProfileSource[] }) {
  const lines = o.candidates.map((c, i) => `${i + 1}. ${[c.name, ...profileFacts(c).slice(0, 3)].join(" · ")}${c.skills ? ` — ${c.skills.replace(/\s+/g, " ").slice(0, 80)}` : ""}`);
  return `Hello${o.contact ? ` ${o.contact}` : ""}, here ${lines.length === 1 ? "is 1 shortlisted candidate" : `are ${lines.length} shortlisted candidates`} for ${o.title} from ${o.agency}:\n\n${lines.join("\n")}\n\nSee their photos and profiles, and tell us who to interview or hire:\n${o.link}`;
}
/** Ghana-friendly WhatsApp link; without a usable phone it opens the contact picker. */
export function whatsappLink(phone: string | null | undefined, text: string) {
  let d = (phone ?? "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("0")) d = `233${d.slice(1)}`;
  return `https://wa.me/${d.length >= 10 ? d : ""}?text=${encodeURIComponent(text)}`;
}

/** Validates public answers against the form's own fields. Returns an error message or the cleaned answers. */
export function checkAnswers(fields: FormField[], raw: Record<string, unknown>): { ok: true; answers: Record<string, string> } | { ok: false; error: string } {
  const answers: Record<string, string> = {};
  for (const f of fields) {
    const v = String(raw[f.id] ?? "").trim().slice(0, f.type === "textarea" ? 4000 : 300);
    if (f.required && !v) return { ok: false, error: `${f.label} is required.` };
    if (v && f.type === "email" && !z.string().email().safeParse(v).success) return { ok: false, error: `${f.label} must be a valid email.` };
    if (v && f.type === "number" && Number.isNaN(Number(v))) return { ok: false, error: `${f.label} must be a number.` };
    if (v && f.type === "select" && f.options && !f.options.includes(v)) return { ok: false, error: `Choose a valid option for ${f.label}.` };
    if (v) answers[f.id] = v;
  }
  return { ok: true, answers };
}
