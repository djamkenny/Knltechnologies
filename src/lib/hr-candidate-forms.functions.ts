import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  candidateFormDefinitionSchema,
  candidateFormSaveSchema,
  validateCandidateFormAnswers,
} from "@/lib/candidate-forms";

const uuid = z.string().uuid();

async function applicantScope(userId: string) {
  const { operationsScope, assertAgencyRecord } = await import("@/lib/hr-operations.server");
  return {
    scope: await operationsScope(userId, "candidates"),
    assertAgencyRecord,
  };
}

export const saveApplicantForm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => candidateFormSaveSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { scope, assertAgencyRecord } = await applicantScope(context.userId);
    await assertAgencyRecord(scope, "candidates", data.candidate_id);
    const appointment = await scope.db
      .from("hr_hiring_events")
      .select("id")
      .eq("id", data.hiring_event_id)
      .eq("candidate_id", data.candidate_id)
      .eq("partner_id", scope.partnerId)
      .maybeSingle();
    if (appointment.error || !appointment.data) {
      throw new Error("Choose an appointment from this applicant's record.");
    }

    const { id, ...values } = data;
    if (!id) {
      const result = await scope.db
        .from("hr_candidate_forms")
        .insert({
          ...values,
          partner_id: scope.partnerId,
          token: crypto.randomUUID(),
          created_by: context.userId,
        })
        .select(
          "id,candidate_id,hiring_event_id,title,description,fields,token,created_at,submitted_at,is_open",
        )
        .single();
      if (result.error || !result.data) throw new Error("Could not create the applicant form.");
      return result.data;
    }

    const result = await scope.db
      .from("hr_candidate_forms")
      .update(values)
      .eq("id", id)
      .eq("partner_id", scope.partnerId)
      .eq("candidate_id", data.candidate_id)
      .is("submitted_at", null)
      .select(
        "id,candidate_id,hiring_event_id,title,description,fields,token,created_at,submitted_at,is_open",
      )
      .maybeSingle();
    if (result.error || !result.data) {
      throw new Error("This form is already submitted or no longer available to edit.");
    }
    return result.data;
  });

export const getApplicantPublicForm = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ token: uuid }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const result = await db
      .from("hr_candidate_forms")
      .select("title,description,fields,is_open,submitted_at")
      .eq("token", data.token)
      .maybeSingle();
    if (result.error) throw new Error("Could not load this applicant form.");
    if (!result.data) return null;
    if (result.data.submitted_at) {
      return { title: result.data.title, description: "", fields: [], submitted: true as const };
    }
    if (!result.data.is_open) return null;
    const definition = candidateFormDefinitionSchema.parse({
      title: result.data.title,
      description: result.data.description,
      fields: result.data.fields,
    });
    return {
      ...definition,
      submitted: false as const,
    };
  });

export const submitApplicantPublicForm = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        token: uuid,
        answers: z.record(z.string().max(40), z.string().max(4000)),
      })
      .refine((value) => Object.keys(value.answers).length <= 30, "Too many answers.")
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const form = await db
      .from("hr_candidate_forms")
      .select("id,title,description,fields,is_open,submitted_at")
      .eq("token", data.token)
      .maybeSingle();
    if (form.error) throw new Error("Could not verify this applicant form.");
    if (!form.data || !form.data.is_open || form.data.submitted_at) {
      return { ok: false as const, error: "This applicant form is no longer accepting responses." };
    }
    const definition = candidateFormDefinitionSchema.parse({
      title: form.data.title,
      description: form.data.description,
      fields: form.data.fields,
    });
    const checked = validateCandidateFormAnswers(definition.fields, data.answers);
    if (!checked.ok) return { ok: false as const, error: checked.error };
    const result = await db
      .from("hr_candidate_forms")
      .update({
        answers: checked.answers,
        submitted_at: new Date().toISOString(),
        is_open: false,
      })
      .eq("id", form.data.id)
      .eq("is_open", true)
      .is("submitted_at", null)
      .select("id")
      .maybeSingle();
    if (result.error) throw new Error("Could not save your response. Please try again.");
    if (!result.data) {
      return { ok: false as const, error: "This applicant form has already been submitted." };
    }
    return { ok: true as const };
  });
