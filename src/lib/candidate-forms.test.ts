import { describe, expect, it } from "vitest";
import {
  candidateFormDefinitionSchema,
  validateCandidateFormAnswers,
  type CandidateFormField,
} from "./candidate-forms";

const fields: CandidateFormField[] = [
  { id: "email", label: "Email address", type: "email", required: true },
  {
    id: "availability",
    label: "Availability",
    type: "select",
    required: true,
    options: ["Full-time", "Part-time"],
  },
  { id: "notes", label: "Notes", type: "textarea", required: false },
];

describe("applicant-specific forms", () => {
  it("requires unique question IDs and choices for select questions", () => {
    const result = candidateFormDefinitionSchema.safeParse({
      title: "Appointment follow-up",
      description: "",
      fields: [
        { id: "choice", label: "Availability", type: "select", required: true },
        { id: "choice", label: "Another answer", type: "text", required: false },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("validates required answers and choices before saving", () => {
    expect(validateCandidateFormAnswers(fields, { email: "applicant@example.com" })).toMatchObject({
      ok: false,
      error: "Complete: Availability.",
    });
    expect(
      validateCandidateFormAnswers(fields, {
        email: "applicant@example.com",
        availability: "Remote",
      }),
    ).toMatchObject({ ok: false });
  });

  it("keeps only answers defined by the candidate's form", () => {
    expect(
      validateCandidateFormAnswers(fields, {
        email: "applicant@example.com",
        availability: "Full-time",
        notes: "Can start in January.",
      }),
    ).toEqual({
      ok: true,
      answers: {
        email: "applicant@example.com",
        availability: "Full-time",
        notes: "Can start in January.",
      },
    });
    expect(
      validateCandidateFormAnswers(fields, {
        email: "applicant@example.com",
        availability: "Full-time",
        admin_note: "not a form question",
      }),
    ).toMatchObject({ ok: false });
  });
});
