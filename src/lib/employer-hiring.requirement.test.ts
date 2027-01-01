// @vitest-environment node
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

let db: PGlite;
beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  // The restored project contains duplicate legacy snapshots, so replay this workflow's real migrations in isolation.
  await db.exec(`
    CREATE EXTENSION pgcrypto;
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION public.current_partner_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION public.has_role(uuid, text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
    CREATE TABLE public.partners (id uuid PRIMARY KEY, name text NOT NULL, slug text NOT NULL UNIQUE);
    CREATE TABLE public.profiles (id uuid, partner_id uuid);
  `);
  const migrations = [
    "20261211191101_5e5d0181-38c2-4836-ae67-a41439b95a67.sql",
    "20261211192430_d745a8f0-bcd0-4a52-af3c-66e026e065ff.sql",
    "20261211193735_0d7d956a-1e70-4311-8eb8-035159f3b772.sql",
    "20261211213928_015b7734-a69f-46ca-92f0-6064ace10644.sql",
    "20261215120639_5442d8d8-6456-4fe0-8ab9-6af3378db3e0.sql",
    "20261223000159_49d4dcaf-d063-44e2-9966-d5d9c72c41a9.sql",
    "20261225021538_1c1e6ebb-9421-4fd1-903e-b22b18bacae6.sql",
    "20261230111500_candidate_followup_workflow.sql",
    "20261230122000_applicant_specific_forms.sql",
    "20261230143800_recruit_application_correction_links.sql",
    "20270101193000_records_attendance_outcome.sql",
  ];
  for (const file of migrations)
    await db.exec(readFileSync(join(process.cwd(), "supabase/migrations", file), "utf8"));
}, 60_000);

async function seedShortlist() {
  const ids = {
    partner: randomUUID(),
    client: randomUUID(),
    job: randomUUID(),
    candidate: randomUUID(),
    shortlist: randomUUID(),
    creator: randomUUID(),
  };
  await db.query("INSERT INTO public.partners (id,name,slug) VALUES ($1,$2,$3)", [
    ids.partner,
    "Test Staffing Agency",
    `agency-${ids.partner}`,
  ]);
  await db.query("INSERT INTO public.recruit_clients (id,partner_id,name) VALUES ($1,$2,$3)", [
    ids.client,
    ids.partner,
    "Harbour Hotel",
  ]);
  await db.query(
    "INSERT INTO public.recruit_jobs (id,partner_id,client_id,title) VALUES ($1,$2,$3,$4)",
    [ids.job, ids.partner, ids.client, "Room attendant"],
  );
  await db.query(
    "INSERT INTO public.recruit_candidates (id,partner_id,job_id,name,stage) VALUES ($1,$2,$3,$4,$5)",
    [ids.candidate, ids.partner, ids.job, "Ama Applicant", "interview"],
  );
  await db.query(
    "INSERT INTO public.hr_shortlists (id,partner_id,token,title,client_id,job_id,candidate_ids,created_by,expires_at) VALUES ($1,$2,$3,$4,$5,$6,ARRAY[$7]::uuid[],$8,$9)",
    [
      ids.shortlist,
      ids.partner,
      randomUUID().replaceAll("-", ""),
      "Hotel staff",
      ids.client,
      ids.job,
      ids.candidate,
      ids.creator,
      "2099-01-01T00:00:00Z",
    ],
  );
  return ids;
}

async function approve(ids: Awaited<ReturnType<typeof seedShortlist>>) {
  await db.query(
    "INSERT INTO public.hr_shortlist_decisions (shortlist_id,partner_id,candidate_id,decision) VALUES ($1,$2,$3,$4) ON CONFLICT (shortlist_id,candidate_id) DO UPDATE SET decision = EXCLUDED.decision, updated_at = now()",
    [ids.shortlist, ids.partner, ids.candidate, "approve"],
  );
}

describe("Employer-approved candidates are recorded as hired", () => {
  it("An employer approval creates an active placement and marks the candidate Hired", async () => {
    const ids = await seedShortlist();
    await approve(ids);
    const candidate = await db.query<{ stage: string }>(
      "SELECT stage FROM public.recruit_candidates WHERE id = $1",
      [ids.candidate],
    );
    const employee = await db.query<{
      name: string;
      role: string;
      client_id: string;
      status: string;
      start_date: string | null;
    }>(
      "SELECT name,role,client_id,status,start_date FROM public.recruit_employees WHERE partner_id = $1 AND candidate_id = $2",
      [ids.partner, ids.candidate],
    );
    const event = await db.query<{ outcome: string }>(
      "SELECT outcome FROM public.hr_hiring_events WHERE partner_id = $1 AND candidate_id = $2 AND kind = 'employer_interview'",
      [ids.partner, ids.candidate],
    );
    expect(candidate.rows[0]?.stage).toBe("placed");
    expect(employee.rows).toHaveLength(1);
    expect(employee.rows[0]).toMatchObject({
      name: "Ama Applicant",
      role: "Room attendant",
      client_id: ids.client,
      status: "active",
    });
    expect(employee.rows[0]?.start_date).not.toBeNull();
    expect(event.rows[0]?.outcome).toBe("hired");
  });

  it("Repeated employer approval never creates a second employment record", async () => {
    const ids = await seedShortlist();
    await approve(ids);
    await approve(ids);
    const employees = await db.query<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM public.recruit_employees WHERE partner_id = $1 AND candidate_id = $2",
      [ids.partner, ids.candidate],
    );
    const events = await db.query<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM public.hr_hiring_events WHERE partner_id = $1 AND candidate_id = $2 AND kind = 'employer_interview' AND outcome = 'hired'",
      [ids.partner, ids.candidate],
    );
    expect(employees.rows[0]?.count).toBe(1);
    expect(events.rows[0]?.count).toBe(1);
  });
});

describe("Candidate follow-up contact history", () => {
  it("stores a contact result against the candidate and agency", async () => {
    const ids = await seedShortlist();
    await db.query(
      "INSERT INTO public.hr_candidate_contacts (partner_id,candidate_id,method,outcome,notes,created_by) VALUES ($1,$2,$3,$4,$5,$6)",
      [ids.partner, ids.candidate, "call", "no_answer", "Try again tomorrow.", ids.creator],
    );
    const contacts = await db.query<{ method: string; outcome: string; notes: string }>(
      "SELECT method,outcome,notes FROM public.hr_candidate_contacts WHERE partner_id = $1 AND candidate_id = $2",
      [ids.partner, ids.candidate],
    );
    expect(contacts.rows).toEqual([
      { method: "call", outcome: "no_answer", notes: "Try again tomorrow." },
    ]);
  });
});

describe("Applicant appointment attendance", () => {
  it("allows an appointment to be explicitly recorded as attended", async () => {
    const ids = await seedShortlist();
    await db.query(
      "INSERT INTO public.hr_hiring_events (partner_id,candidate_id,kind,scheduled_at,outcome,created_by) VALUES ($1,$2,'screening',$3,'attended',$4)",
      [ids.partner, ids.candidate, "2027-01-02T10:00:00Z", ids.creator],
    );
    const event = await db.query<{ outcome: string }>(
      "SELECT outcome FROM public.hr_hiring_events WHERE partner_id = $1 AND candidate_id = $2",
      [ids.partner, ids.candidate],
    );
    expect(event.rows[0]?.outcome).toBe("attended");
  });
});

describe("Applicant-specific forms", () => {
  it("stores form questions and responses with the candidate appointment", async () => {
    const ids = await seedShortlist();
    const appointmentId = randomUUID();
    const token = randomUUID();
    await db.query(
      "INSERT INTO public.hr_hiring_events (id,partner_id,candidate_id,kind,scheduled_at,created_by) VALUES ($1,$2,$3,'screening',$4,$5)",
      [appointmentId, ids.partner, ids.candidate, "2026-12-31T12:00:00Z", ids.creator],
    );
    await db.query(
      "INSERT INTO public.hr_candidate_forms (partner_id,candidate_id,hiring_event_id,title,fields,token,created_by) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)",
      [
        ids.partner,
        ids.candidate,
        appointmentId,
        "Appointment follow-up",
        JSON.stringify([
          { id: "availability", label: "Availability", type: "text", required: true },
        ]),
        token,
        ids.creator,
      ],
    );
    await db.query(
      "UPDATE public.hr_candidate_forms SET answers = $1::jsonb, submitted_at = now(), is_open = false WHERE token = $2",
      [JSON.stringify({ availability: "Full-time" }), token],
    );
    const record = await db.query<{
      candidate_id: string;
      hiring_event_id: string;
      title: string;
      answers: { availability: string };
    }>(
      "SELECT candidate_id,hiring_event_id,title,answers FROM public.hr_candidate_forms WHERE token = $1",
      [token],
    );
    expect(record.rows[0]).toMatchObject({
      candidate_id: ids.candidate,
      hiring_event_id: appointmentId,
      title: "Appointment follow-up",
      answers: { availability: "Full-time" },
    });
  });

  async function seedSubmittedApplication() {
    const ids = await seedShortlist();
    const formId = randomUUID();
    const responseId = randomUUID();
    await db.query(
      "INSERT INTO public.recruit_forms (id,partner_id,title,kind,fields,slug) VALUES ($1,$2,$3,'application',$4::jsonb,$5)",
      [
        formId,
        ids.partner,
        "Room attendant application",
        JSON.stringify([
          { id: "name", label: "Full name", type: "text", required: true },
          { id: "email", label: "Email", type: "email", required: true },
          { id: "experience", label: "Work experience", type: "textarea", required: false },
        ]),
        `apply-${formId}`,
      ],
    );
    await db.query(
      "INSERT INTO public.recruit_form_responses (id,partner_id,form_id,answers) VALUES ($1,$2,$3,$4::jsonb)",
      [
        responseId,
        ids.partner,
        formId,
        JSON.stringify({
          name: "Ama Applicant",
          email: "ama@example.com",
          experience: "Worked in hospitality",
          availability: "Full-time",
        }),
      ],
    );
    await db.query(
      "UPDATE public.recruit_candidates SET response_id = $1, email = $2, experience = $3 WHERE id = $4 AND partner_id = $5",
      [responseId, "ama@example.com", "Worked in hospitality", ids.candidate, ids.partner],
    );
    return { ...ids, formId, responseId };
  }

  async function issueApplicationUpdate(
    ids: Awaited<ReturnType<typeof seedSubmittedApplication>>,
    tokenHash: string,
  ) {
    const result = await db.query<{ id: string }>(
      `SELECT public.issue_recruit_application_update(
        $1,$2,$3,$4,$5::jsonb,$6,$7
      ) AS id`,
      [
        ids.partner,
        ids.candidate,
        ids.responseId,
        tokenHash,
        JSON.stringify(["experience"]),
        "Please add the dates for your last two jobs.",
        ids.creator,
      ],
    );
    return result.rows[0]!.id;
  }

  describe("Applicant application correction links", () => {
    it("reissues links by revoking the old one and updates only the requested answers once", async () => {
      const ids = await seedSubmittedApplication();
      const firstTokenHash = "11".repeat(32);
      const nextTokenHash = "22".repeat(32);
      const firstId = await issueApplicationUpdate(ids, firstTokenHash);
      const nextId = await issueApplicationUpdate(ids, nextTokenHash);

      const issued = await db.query<{ id: string; status: string }>(
        "SELECT id,status FROM public.recruit_application_updates WHERE id = ANY($1::uuid[])",
        [[firstId, nextId]],
      );
      expect(Object.fromEntries(issued.rows.map((row) => [row.id, row.status]))).toEqual({
        [firstId]: "cancelled",
        [nextId]: "pending",
      });

      const candidateId = await db.query<{ complete_recruit_application_update: string }>(
        "SELECT public.complete_recruit_application_update($1,$2::jsonb,$3::jsonb)",
        [
          nextTokenHash,
          JSON.stringify({ experience: "Hotel work, 2022 to 2025" }),
          JSON.stringify({ experience: "Hotel work, 2022 to 2025" }),
        ],
      );
      const response = await db.query<{ answers: Record<string, string> }>(
        "SELECT answers FROM public.recruit_form_responses WHERE id = $1",
        [ids.responseId],
      );
      const candidate = await db.query<{ email: string; experience: string }>(
        "SELECT email,experience FROM public.recruit_candidates WHERE id = $1",
        [ids.candidate],
      );
      const history = await db.query<{
        status: string;
        previous_answers: Record<string, string>;
        submitted_answers: Record<string, string>;
      }>(
        "SELECT status,previous_answers,submitted_answers FROM public.recruit_application_updates WHERE id = $1",
        [nextId],
      );
      expect(candidateId.rows[0]?.complete_recruit_application_update).toBe(ids.candidate);
      expect(response.rows[0]?.answers).toMatchObject({
        name: "Ama Applicant",
        email: "ama@example.com",
        experience: "Hotel work, 2022 to 2025",
        availability: "Full-time",
      });
      expect(candidate.rows[0]).toEqual({
        email: "ama@example.com",
        experience: "Hotel work, 2022 to 2025",
      });
      expect(history.rows[0]).toMatchObject({
        status: "completed",
        previous_answers: { experience: "Worked in hospitality" },
        submitted_answers: { experience: "Hotel work, 2022 to 2025" },
      });
      await expect(
        db.query("SELECT public.complete_recruit_application_update($1,$2::jsonb,$3::jsonb)", [
          nextTokenHash,
          JSON.stringify({ experience: "Try again" }),
          JSON.stringify({ experience: "Try again" }),
        ]),
      ).rejects.toThrow("expired or was already used");
    });

    it("rejects expired links and changes to fields that were not requested", async () => {
      const ids = await seedSubmittedApplication();
      const tokenHash = "33".repeat(32);
      const requestId = await issueApplicationUpdate(ids, tokenHash);
      await expect(
        db.query("SELECT public.complete_recruit_application_update($1,$2::jsonb,$3::jsonb)", [
          tokenHash,
          JSON.stringify({ email: "wrong@example.com" }),
          JSON.stringify({ email: "wrong@example.com" }),
        ]),
      ).rejects.toThrow("Invalid application update answers");
      await db.query(
        "UPDATE public.recruit_application_updates SET expires_at = now() - interval '1 minute' WHERE id = $1",
        [requestId],
      );
      await expect(
        db.query("SELECT public.complete_recruit_application_update($1,$2::jsonb,$3::jsonb)", [
          tokenHash,
          JSON.stringify({ email: "wrong@example.com" }),
          JSON.stringify({ email: "wrong@example.com" }),
        ]),
      ).rejects.toThrow("expired or was already used");
    });
  });
});
