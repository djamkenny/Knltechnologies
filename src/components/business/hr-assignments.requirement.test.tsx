// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RecruitView } from "./recruit-views";
import { saveHrTask } from "@/lib/hr.functions";

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/hr-matching.functions", () => ({ setAutoScreening: vi.fn(), autoScreenApplication: vi.fn() }));
vi.mock("@/lib/recruit.functions", () => ({
  getRecruitData: vi.fn(),
  saveRecruit: vi.fn(),
  deleteRecruit: vi.fn(),
  hireCandidate: vi.fn(),
}));
vi.mock("@/lib/hr-operations.functions", () => ({
  getApplicationDocuments: vi.fn(async () => []),
  listAgencyDocuments: vi.fn(async () => []),
}));
vi.mock("@/lib/hr.functions", () => ({ saveHrTask: vi.fn(async () => ({ ok: true })) }));

vi.mock("@/lib/hr-addons.functions", () => ({ getHrAddons: vi.fn(async () => ({ owner: true, active: {} })), buyHrAddon: vi.fn(), verifyHrAddon: vi.fn() }));
vi.mock("@/lib/hr-shortlist.functions", () => ({ getCandidateFiles: vi.fn(async () => []), setCandidateStage: vi.fn(), screenCandidates: vi.fn(), shortlistTop: vi.fn(), createShortlist: vi.fn(), listShortlists: vi.fn(async () => []), deleteShortlist: vi.fn(), getScreeningGuide: vi.fn(async () => ({ owner: true, rules: "", documents: [] })), saveScreeningRules: vi.fn(), uploadScreeningGuide: vi.fn(), deleteScreeningGuide: vi.fn() }));
const home = {
  me: {
    role: "owner" as const,
    partnerId: "agency-one",
    memberId: null,
    name: "Owner",
    agency: "Prime Staffing",
    employeeId: null,
    features: null,
  },
  brand: { name: null, tagline: null, color: null, logo: null },
  plan: { active: true, until: "2999-01-01T00:00:00Z", price: 600 },
  members: [
    {
      id: "member-one",
      role: "recruiter" as const,
      name: "Rita Recruiter",
      email: "rita@example.com",
      employee_id: null,
      active: true,
      created_at: "2026-12-12",
      features: null,
    },
  ],
  tasks: [
    {
      id: "task-one",
      member_id: "member-one",
      client_id: null,
      title: "Screen Alex",
      preset: "screen",
      instructions: "Call and confirm availability.",
      due_date: null,
      priority: "normal",
      status: "in_progress",
      submission_note: null,
      submission_link: null,
      review_note: null,
      submitted_at: null,
      approved_at: null,
      created_at: "2026-12-12",
      entity_type: "candidates" as const,
      entity_id: "candidate-one",
      record_label: "Alex Applicant",
      progress_note: "Calling to confirm availability",
      progress_at: "2026-12-12T11:00:00Z",
      started_at: "2026-12-12T10:30:00Z",
    },
  ],
  placement: null,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function open(withAssignment = true) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(["recruit"], {
    clients: [],
    jobs: [],
    employees: [],
    forms: [],
    responses: [],
    candidates: [
      {
        id: "candidate-one",
        name: "Alex Applicant",
        stage: "new",
        source: "Online form",
        created_at: "2026-12-12T10:00:00Z",
      },
    ],
  });
  const hr = { ...home, tasks: withAssignment ? home.tasks : [] };
  render(
    <QueryClientProvider client={client}>
      <RecruitView m="candidates" hr={hr} />
    </QueryClientProvider>,
  );
}

describe("Agency staff see only their own assignments", () => {
  it("A recruiter cannot see another recruiter’s assignment on a candidate record", () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    client.setQueryData(["recruit"], {
      clients: [],
      jobs: [],
      employees: [],
      forms: [],
      responses: [],
      candidates: [
        {
          id: "candidate-one",
          name: "Alex Applicant",
          stage: "new",
          source: "Online form",
          created_at: "2026-12-12T10:00:00Z",
        },
      ],
    });
    const otherTask = {
      ...home.tasks[0]!,
      id: "task-other",
      member_id: "member-other",
      progress_note: "Another recruiter’s private update",
    };
    const staffHome = {
      ...home,
      me: {
        ...home.me,
        role: "recruiter" as const,
        memberId: "member-one",
        name: "Rita Recruiter",
      },
      members: [],
      tasks: [otherTask, home.tasks[0]!],
    };
    render(
      <QueryClientProvider client={client}>
        <RecruitView m="candidates" hr={staffHome} />
      </QueryClientProvider>,
    );
    expect(screen.getByText("Assigned to you")).toBeTruthy();
    expect(screen.getByText("Calling to confirm availability")).toBeTruthy();
    expect(screen.queryByText("Another recruiter’s private update")).toBeNull();
  });
});

describe("Agency owners can assign records with instructions and follow staff progress", () => {
  it("The agency owner sees who is assigned to a candidate and their latest progress", () => {
    open();
    expect(screen.getByText("Rita Recruiter")).toBeTruthy();
    expect(screen.getByText("In progress")).toBeTruthy();
    expect(screen.getByText("Calling to confirm availability")).toBeTruthy();
  });

  it("The agency owner sends a candidate to a recruiter with instructions", async () => {
    open(false);
    fireEvent.click(screen.getByRole("button", { name: "Assign Alex Applicant" }));
    const dialog = screen.getByRole("dialog", { name: "Assign work" });
    fireEvent.change(screen.getByLabelText("Task title"), {
      target: { value: "Screen Alex Applicant" },
    });
    fireEvent.change(screen.getByLabelText("Instructions"), {
      target: { value: "Call Alex, confirm availability and record the outcome." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send assignment" }));
    await waitFor(() => expect(saveHrTask).toHaveBeenCalled());
    expect(dialog).toBeDefined();
    expect(vi.mocked(saveHrTask).mock.calls[0]?.[0]).toMatchObject({
      data: {
        member_id: "member-one",
        entity_type: "candidates",
        entity_id: "candidate-one",
        record_label: "Alex Applicant",
        title: "Screen Alex Applicant",
        instructions: "Call Alex, confirm availability and record the outcome.",
      },
    });
  });
});
