import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const uuid = z.string().uuid();
const eventSchema = z.object({
  id: uuid.optional(),
  candidate_id: uuid,
  client_id: uuid.nullable(),
  member_id: uuid.nullable(),
  kind: z.enum(["screening", "employer_interview", "follow_up"]),
  scheduled_at: z.string().datetime({ offset: true }),
  location: z.string().trim().max(300),
  preparation: z.string().trim().max(2000),
  outcome: z.enum(["scheduled", "attended", "passed", "not_suitable", "hired", "no_show", "reschedule"]),
  notes: z.string().trim().max(4000),
});

async function followUpScope(userId: string) {
  const { operationsScope, assertAgencyRecord } = await import("@/lib/hr-operations.server");
  const scope = await operationsScope(userId, "candidates");
  return { scope, assertAgencyRecord };
}

export const getCandidateFollowUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ candidate_id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { scope, assertAgencyRecord } = await followUpScope(context.userId);
    await assertAgencyRecord(scope, "candidates", data.candidate_id);
    const [contacts, events, members, forms] = await Promise.all([
      scope.db
        .from("hr_candidate_contacts")
        .select("*")
        .eq("partner_id", scope.partnerId)
        .eq("candidate_id", data.candidate_id)
        .order("contacted_at", { ascending: false })
        .limit(100),
      scope.db
        .from("hr_hiring_events")
        .select("*")
        .eq("partner_id", scope.partnerId)
        .eq("candidate_id", data.candidate_id)
        .order("scheduled_at", { ascending: false })
        .limit(100),
      scope.db
        .from("hr_members")
        .select("id,name")
        .eq("partner_id", scope.partnerId)
        .eq("active", true)
        .eq("role", "recruiter"),
      scope.db
        .from("hr_candidate_forms")
        .select(
          "id,candidate_id,hiring_event_id,title,description,fields,token,created_at,submitted_at,is_open,answers",
        )
        .eq("partner_id", scope.partnerId)
        .eq("candidate_id", data.candidate_id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (contacts.error || events.error || members.error || forms.error)
      throw new Error("Could not load candidate follow-up history.");
    return {
      contacts: contacts.data ?? [],
      events: events.data ?? [],
      members: members.data ?? [],
      forms: forms.data ?? [],
    };
  });

export const recordCandidateContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        candidate_id: uuid,
        method: z.enum(["call", "whatsapp", "in_person", "other"]),
        outcome: z.enum([
          "confirmed",
          "no_answer",
          "callback",
          "info_sent",
          "not_interested",
          "other",
        ]),
        notes: z.string().trim().max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { scope, assertAgencyRecord } = await followUpScope(context.userId);
    await assertAgencyRecord(scope, "candidates", data.candidate_id);
    const result = await scope.db.from("hr_candidate_contacts").insert({
      ...data,
      partner_id: scope.partnerId,
      created_by: context.userId,
    });
    if (result.error) throw new Error("Could not save this contact record.");
    return { ok: true };
  });

export const saveCandidateAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => eventSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { scope, assertAgencyRecord } = await followUpScope(context.userId);
    await assertAgencyRecord(scope, "candidates", data.candidate_id);
    if (data.client_id) await assertAgencyRecord(scope, "clients", data.client_id);
    if (data.kind === "employer_interview" && !data.client_id) {
      throw new Error("Choose the hiring company for this interview.");
    }
    if (data.member_id) {
      const member = await scope.db
        .from("hr_members")
        .select("id")
        .eq("id", data.member_id)
        .eq("partner_id", scope.partnerId)
        .eq("role", "recruiter")
        .eq("active", true)
        .maybeSingle();
      if (member.error || !member.data) throw new Error("Choose an active recruiter.");
    }
    const { id, ...values } = data;
    const row = { ...values, partner_id: scope.partnerId };
    const result = id
      ? await scope.db
          .from("hr_hiring_events")
          .update(row)
          .eq("id", id)
          .eq("candidate_id", data.candidate_id)
          .eq("partner_id", scope.partnerId)
          .select("id")
          .single()
      : await scope.db
          .from("hr_hiring_events")
          .insert({ ...row, created_by: context.userId })
          .select("id")
          .single();
    if (result.error) throw new Error("Could not save the appointment.");
    return { ok: true };
  });
