import { z } from "zod";

export const candidateFormFieldSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]{1,40}$/),
  label: z.string().trim().min(1).max(120),
  type: z.enum(["text", "email", "phone", "textarea", "number", "date", "select"]),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
});

const formDefinitionBaseSchema = z.object({
  title: z.string().trim().min(1, "Add a form title.").max(150),
  description: z.string().trim().max(1000),
  fields: z.array(candidateFormFieldSchema).min(1, "Add at least one question.").max(30),
});

function validateDefinition(form: z.infer<typeof formDefinitionBaseSchema>, ctx: z.RefinementCtx) {
  const ids = new Set<string>();
  form.fields.forEach((field, index) => {
    if (ids.has(field.id)) {
      ctx.addIssue({
        code: "custom",
        message: "Every question needs a unique ID.",
        path: ["fields", index, "id"],
      });
    }
    ids.add(field.id);
    if (field.type === "select" && !field.options?.length) {
      ctx.addIssue({
        code: "custom",
        message: "Add at least one choice.",
        path: ["fields", index, "options"],
      });
    }
  });
}

export const candidateFormDefinitionSchema =
  formDefinitionBaseSchema.superRefine(validateDefinition);
export const candidateFormSaveSchema = formDefinitionBaseSchema
  .extend({
    id: z.string().uuid().optional(),
    candidate_id: z.string().uuid(),
    hiring_event_id: z.string().uuid(),
  })
  .superRefine(validateDefinition);

export type CandidateFormField = z.infer<typeof candidateFormFieldSchema>;
export type CandidateFormDefinition = z.infer<typeof candidateFormDefinitionSchema>;

export function validateCandidateFormAnswers(
  fields: CandidateFormField[],
  raw: Record<string, string>,
): { ok: true; answers: Record<string, string> } | { ok: false; error: string } {
  const allowed = new Set(fields.map((field) => field.id));
  if (Object.keys(raw).some((key) => !allowed.has(key))) {
    return { ok: false, error: "This form has changed. Reload the page and try again." };
  }

  const answers: Record<string, string> = {};
  for (const field of fields) {
    const value = (raw[field.id] ?? "").trim();
    if (!value && field.required) {
      return { ok: false, error: `Complete: ${field.label}.` };
    }
    if (!value) continue;
    if (field.type === "email" && !z.string().email().safeParse(value).success) {
      return { ok: false, error: `Enter a valid email address for ${field.label}.` };
    }
    if (field.type === "number" && !Number.isFinite(Number(value))) {
      return { ok: false, error: `Enter a valid number for ${field.label}.` };
    }
    if (field.type === "date" && !isDate(value)) {
      return { ok: false, error: `Enter a valid date for ${field.label}.` };
    }
    if (field.type === "select" && !field.options?.includes(value)) {
      return { ok: false, error: `Choose one of the listed options for ${field.label}.` };
    }
    const maxLength = field.type === "textarea" ? 4000 : 300;
    if (value.length > maxLength) {
      return { ok: false, error: `${field.label} is too long.` };
    }
    answers[field.id] = value;
  }
  return { ok: true, answers };
}

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
