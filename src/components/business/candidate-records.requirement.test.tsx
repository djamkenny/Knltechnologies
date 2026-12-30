// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RecruitView } from "./recruit-views";

type MockAppointment = {
  id: string;
  kind: "screening" | "employer_interview" | "follow_up";
  scheduled_at: string;
  location: string | null;
  preparation: string | null;
  outcome: string;
  notes: string | null;
  client_id: string | null;
  member_id: string | null;
};
const {
  getCandidateFollowUp,
  recordCandidateContact,
  saveCandidateAppointment,
  saveApplicantForm,
} = vi.hoisted(() => ({
  getCandidateFollowUp: vi.fn(async () => ({
    contacts: [],
    events: [] as MockAppointment[],
    members: [],
    forms: [],
  })),
  recordCandidateContact: vi.fn(async (..._args: unknown[]) => ({ ok: true })),
  saveCandidateAppointment: vi.fn(async (..._args: unknown[]) => ({ ok: true })),
  saveApplicantForm: vi.fn(async (..._args: unknown[]) => ({ id: "form-one", token: "token-one" })),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/hr-matching.functions", () => ({
  setAutoScreening: vi.fn(),
  autoScreenApplication: vi.fn(),
}));
vi.mock("@/lib/recruit.functions", () => ({
  getRecruitData: vi.fn(),
  saveRecruit: vi.fn(),
  deleteRecruit: vi.fn(),
  hireCandidate: vi.fn(),
}));
vi.mock("@/lib/hr-operations.functions", () => ({
  getApplicationDocuments: vi.fn(async () => [
    { name: "Alex CV.pdf", url: "https://files.example/cv?download=Alex%20CV.pdf" },
  ]),
  listAgencyDocuments: vi.fn(async () => []),
}));
vi.mock("@/lib/hr-candidate-followup.functions", () => ({
  getCandidateFollowUp,
  recordCandidateContact,
  saveCandidateAppointment,
}));
vi.mock("@/lib/hr-candidate-forms.functions", () => ({
  saveApplicantForm,
}));
vi.mock("@/lib/hr.functions", () => ({ getHrHome: vi.fn(), saveHrTask: vi.fn() }));
vi.mock("@/lib/hr-addons.functions", () => ({
  getHrAddons: vi.fn(async () => ({ owner: true, active: {} })),
  buyHrAddon: vi.fn(),
  verifyHrAddon: vi.fn(),
}));
vi.mock("@/lib/hr-shortlist.functions", () => ({
  getCandidateFiles: vi.fn(async () => []),
  setCandidateStage: vi.fn(),
  screenCandidates: vi.fn(),
  shortlistTop: vi.fn(),
  createShortlist: vi.fn(),
  listShortlists: vi.fn(async () => []),
  deleteShortlist: vi.fn(),
  getScreeningGuide: vi.fn(async () => ({ owner: true, rules: "", documents: [] })),
  saveScreeningRules: vi.fn(),
  uploadScreeningGuide: vi.fn(),
  deleteScreeningGuide: vi.fn(),
}));
afterEach(cleanup);
function open(
  m: "candidates" | "forms" = "candidates",
  appointments: {
    id: string;
    candidate_id: string;
    kind: string;
    scheduled_at: string;
    outcome: string;
  }[] = [],
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(["recruit", m], {
    clients: [],
    jobs: [],
    employees: [],
    candidates: [
      {
        id: "candidate-one",
        name: "Alex Applicant",
        stage: "screening",
        source: "Online form",
        response_id: "response-one",
        created_at: "2026-12-12T10:00:00Z",
      },
    ],
    forms: [
      {
        id: "form-one",
        title: "Original application",
        fields: [
          { id: "name", label: "Full name" },
          { id: "experience", label: "Experience" },
        ],
      },
    ],
    responses: [
      {
        id: "response-one",
        form_id: "form-one",
        created_at: "2026-12-12T10:00:00Z",
        answers: {
          name: "Alex Applicant",
          experience: "Five years in customer service",
          extra: "Available next month",
          cv: "File: Alex CV.pdf",
        },
      },
    ],
    appointments,
  });
  render(
    <QueryClientProvider client={client}>
      <RecruitView m={m} />
    </QueryClientProvider>,
  );
}
describe("Candidate records show their status and keep submitted applications read-only", () => {
  it("An agency staff member can click the uploaded CV in a candidate record to download it", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "View record for Alex Applicant" }));
    const link = await screen.findByRole("link", { name: "Download Alex CV.pdf" });
    expect(link.getAttribute("href")).toBe("https://files.example/cv?download=Alex%20CV.pdf");
    expect(link.getAttribute("download")).toBe("Alex CV.pdf");
  });
  it("An agency staff member can download the uploaded CV from the original form response", async () => {
    open("forms");
    fireEvent.click(screen.getByRole("button", { name: "Responses (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "View application" }));
    expect(
      (await screen.findByRole("link", { name: "Download Alex CV.pdf" })).getAttribute("href"),
    ).toContain("download=");
  });
  it("An agency staff member sees a candidate in a register with a status indicator instead of a stage mover", () => {
    open();
    expect(screen.getByRole("table", { name: "Candidate register" })).toBeTruthy();
    expect(screen.getByText("Screening")).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Stage for Alex Applicant" })).toBeNull();
  });
  it("An agency staff member can see and filter candidates with a scheduled appointment", () => {
    open("candidates", [
      {
        id: "appointment-one",
        candidate_id: "candidate-one",
        kind: "screening",
        scheduled_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        outcome: "scheduled",
      },
    ]);
    expect(screen.getByText(/^Scheduled ·/)).toBeTruthy();
    const scheduledList = screen.getByRole("button", { name: "Scheduled (1)" });
    fireEvent.click(scheduledList);
    expect(scheduledList.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "View record for Alex Applicant" })).toBeTruthy();
  });
  it("An agency staff member opens a candidate and reads every original answer without edit controls", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "View record for Alex Applicant" }));
    const application = within(screen.getByRole("region", { name: "Submitted application" }));
    expect(application.getByText("Five years in customer service")).toBeTruthy();
    expect(application.getByText("Available next month")).toBeTruthy();
    expect(application.queryByRole("textbox")).toBeNull();
    expect(application.queryByRole("button", { name: /edit|save|delete/i })).toBeNull();
  });
  it("An agency staff member opens a form response and sees the complete read-only application", () => {
    open("forms");
    fireEvent.click(screen.getByRole("button", { name: "Responses (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "View application" }));
    const application = within(screen.getByRole("region", { name: "Submitted application" }));
    expect(application.getByText("Available next month")).toBeTruthy();
    expect(application.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete response" })).toBeNull();
  });
  it("Customer service can record a call outcome against the candidate", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "View record for Alex Applicant" }));
    await screen.findByRole("region", { name: "Customer follow-up" });
    fireEvent.change(screen.getByLabelText("Contact method"), { target: { value: "call" } });
    fireEvent.change(screen.getByLabelText("Result"), { target: { value: "no_answer" } });
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Try again tomorrow." } });
    fireEvent.click(screen.getByRole("button", { name: "Record contact" }));
    await waitFor(() =>
      expect(recordCandidateContact.mock.calls[0]?.[0]).toMatchObject({
        data: {
          candidate_id: "candidate-one",
          method: "call",
          outcome: "no_answer",
          notes: "Try again tomorrow.",
        },
      }),
    );
  });
  it("Customer service can schedule screening with location and preparation details", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "View record for Alex Applicant" }));
    await screen.findByRole("region", { name: "Customer follow-up" });
    fireEvent.click(screen.getByRole("button", { name: "Schedule screening" }));
    const dialog = screen.getByRole("dialog", { name: "Schedule screening appointment" });
    fireEvent.change(within(dialog).getByLabelText("Location or map link"), {
      target: { value: "CareerEdu office, Accra" },
    });
    fireEvent.change(within(dialog).getByLabelText("What the candidate should bring or prepare"), {
      target: { value: "CV and national ID" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save appointment" }));
    await waitFor(() =>
      expect(saveCandidateAppointment.mock.calls[0]?.[0]).toMatchObject({
        data: {
          candidate_id: "candidate-one",
          kind: "screening",
          location: "CareerEdu office, Accra",
          preparation: "CV and national ID",
        },
      }),
    );
  });
  it("Customer service creates an applicant form linked to that applicant's appointment", async () => {
    getCandidateFollowUp.mockResolvedValueOnce({
      contacts: [],
      events: [
        {
          id: "appointment-one",
          kind: "screening",
          scheduled_at: "2026-12-31T12:00:00.000Z",
          location: null,
          preparation: null,
          outcome: "scheduled",
          notes: null,
          client_id: null,
          member_id: null,
        },
      ],
      members: [],
      forms: [],
    });
    open();
    fireEvent.click(screen.getByRole("button", { name: "View record for Alex Applicant" }));
    await screen.findByRole("button", { name: "Create applicant form" });
    fireEvent.click(screen.getByRole("button", { name: "Create applicant form" }));
    const builder = screen.getByRole("dialog", { name: "Applicant form builder" });
    fireEvent.change(within(builder).getByLabelText("Form title"), {
      target: { value: "Applicant screening form" },
    });
    fireEvent.click(within(builder).getByRole("button", { name: "Save applicant form" }));
    await waitFor(() =>
      expect(saveApplicantForm.mock.calls.at(-1)?.[0]).toMatchObject({
        data: {
          candidate_id: "candidate-one",
          hiring_event_id: "appointment-one",
          title: "Applicant screening form",
          fields: expect.arrayContaining([
            expect.objectContaining({ id: "attendance", required: true }),
          ]),
        },
      }),
    );
  });
});
