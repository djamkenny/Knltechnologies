// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RecruitView } from "./recruit-views";
import { SharedShortlist } from "@/components/hr/shared-shortlist";
import { getHrAddons } from "@/lib/hr-addons.functions";
import { createShortlist, respondSharedShortlist, screenCandidates, setCandidateStage } from "@/lib/hr-shortlist.functions";
import { publicProfile, screeningText } from "@/lib/recruit";
import { SendToEmployer, SentShortlists } from "@/components/hr/candidate-pipeline";
import { listShortlists } from "@/lib/hr-shortlist.functions";
import type { Rec } from "@/lib/recruit.functions";

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/hr-matching.functions", () => ({ setAutoScreening: vi.fn(), autoScreenApplication: vi.fn() }));
vi.mock("@/lib/recruit.functions", () => ({ getRecruitData: vi.fn(), saveRecruit: vi.fn(), deleteRecruit: vi.fn(), hireCandidate: vi.fn() }));
vi.mock("@/lib/hr-operations.functions", () => ({ getApplicationDocuments: vi.fn(async () => []), listAgencyDocuments: vi.fn(async () => []) }));
vi.mock("@/lib/hr.functions", () => ({ getHrHome: vi.fn(), saveHrTask: vi.fn() }));
vi.mock("@/lib/hr-addons.functions", () => ({ getHrAddons: vi.fn(), buyHrAddon: vi.fn(), verifyHrAddon: vi.fn() }));
vi.mock("@/lib/hr-shortlist.functions", () => ({
  getCandidateFiles: vi.fn(async () => [{ id: "doc-one", candidate_id: "c-new", name: "Ama CV.pdf", category: "CV", mime_type: "application/pdf", url: "https://files.example/ama-cv" }]),
  setCandidateStage: vi.fn(async () => ({ ok: true })),
  screenCandidates: vi.fn(async () => ({ screened: 1, cvsRead: 1 })),
  shortlistTop: vi.fn(async () => ({ shortlisted: 0 })),
  createShortlist: vi.fn(async () => ({ token: "a".repeat(32) })),
  listShortlists: vi.fn(async () => []),
  deleteShortlist: vi.fn(),
  respondSharedShortlist: vi.fn(async () => ({ ok: true })),
  getScreeningGuide: vi.fn(async () => ({ owner: true, rules: "", documents: [] })),
  saveScreeningRules: vi.fn(), uploadScreeningGuide: vi.fn(), deleteScreeningGuide: vi.fn(),
}));

const paid = { ai_screening: "2099-01-01T00:00:00Z" };
beforeEach(() => { vi.mocked(getHrAddons).mockResolvedValue({ owner: true, active: {} }); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function open(extraCandidates: Rec[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(["recruit"], {
    clients: [{ id: "client-one", name: "Harbour Hotel", contact_name: "Mr Mensah", phone: "0240000000" }], jobs: [], employees: [], forms: [], responses: [],
    candidates: [
      { id: "c-new", name: "Ama Newcomer", stage: "new", skills: "Cooking, childcare", age: 29, hometown: "Kumasi", phone: "0241111111", email: "ama@example.com", created_at: "2026-12-12T10:00:00Z" },
      { id: "c-short", name: "Kofi Shortlisted", stage: "shortlisted", skills: "Driving", created_at: "2026-12-11T10:00:00Z" },
      { id: "c-rej", name: "Esi Declined", stage: "rejected", created_at: "2026-12-10T10:00:00Z" },
      ...extraCandidates,
    ],
  });
  render(<QueryClientProvider client={client}><RecruitView m="candidates" /></QueryClientProvider>);
}

describe("Candidates are sorted into applicant, shortlisted, interview, hired and rejected lists", () => {
  it("A recruiter opening the Shortlisted list sees only shortlisted candidates", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Shortlisted (1)" }));
    const register = within(screen.getByRole("table", { name: "Candidate register" }));
    expect(register.getByText("Kofi Shortlisted")).toBeTruthy();
    expect(register.queryByText("Ama Newcomer")).toBeNull();
    expect(register.queryByText("Esi Declined")).toBeNull();
  });
  it("A recruiter moves a new applicant to the shortlist with one button", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Shortlist Ama Newcomer" }));
    await waitFor(() => expect(setCandidateStage).toHaveBeenCalledWith({ data: { id: "c-new", stage: "shortlisted" } }));
  });
  it("A recruiter switches to profile cards and opens a CV inside the workspace", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Profile cards" }));
    const card = within(screen.getByRole("article", { name: "Profile of Ama Newcomer" }));
    expect(card.getByText("29 yrs · Kumasi")).toBeTruthy();
    fireEvent.click(await card.findByRole("button", { name: "View CV of Ama Newcomer" }));
    expect(screen.getByRole("dialog", { name: "Viewing Ama CV.pdf" })).toBeTruthy();
  });
});

describe("HR add-ons work only after they are paid for", () => {
  it("An agency that has not bought AI Screening sees it locked at GHS 200 and cannot screen applicants", async () => {
    open();
    const panel = within(await screen.findByRole("region", { name: "AI screening" }));
    expect(panel.getByText(/GHS 200 per 30 days/)).toBeTruthy();
    expect(panel.queryByRole("button", { name: /Screen .*with AI/ })).toBeNull();
    expect(screenCandidates).not.toHaveBeenCalled();
  });
  it("An agency that paid for AI Screening can screen its unscored applicants", async () => {
    vi.mocked(getHrAddons).mockResolvedValue({ owner: true, active: paid });
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Screen 2 with AI" }));
    await waitFor(() => expect(screenCandidates).toHaveBeenCalledWith({ data: { ids: ["c-new", "c-short"] } }));
  });
});

describe("AI screening judges skills and experience only", () => {
  it("An applicant's name, contact, age, hometown, marital status and children are never given to the AI", () => {
    const text = screeningText({ skills: "Cooking", experience: "Three years as a cook", years_experience: 3 }, { name: "Ama Newcomer", phone: "0241111111", email: "ama@example.com", age: "29", hometown: "Kumasi", marital_status: "Married", children: "2", languages: "English, Twi", cv: "File: Ama CV.pdf" });
    expect(text).toContain("Cooking");
    expect(text).toContain("languages: English, Twi");
    for (const hidden of ["Ama", "0241111111", "ama@example.com", "29", "Kumasi", "Married", "children"]) expect(text).not.toContain(hidden);
  });
});

describe("Employers see shortlisted candidate profiles without contact details", () => {
  it("A recruiter sends two selected candidates to a hiring company as one private link", async () => {
    open();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Ama Newcomer for an employer" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Kofi Shortlisted for an employer" }));
    fireEvent.click(screen.getByRole("button", { name: "Send 2 to employer" }));
    const dialog = within(screen.getByRole("dialog", { name: "Send to employer" }));
    fireEvent.click(dialog.getByRole("button", { name: "Create employer link" }));
    await waitFor(() => expect(createShortlist).toHaveBeenCalledWith({ data: expect.objectContaining({ candidate_ids: ["c-new", "c-short"] }) }));
    expect((await dialog.findByRole("textbox", { name: "Employer link" }) as HTMLInputElement).value).toContain(`/shortlist/${"a".repeat(32)}`);
  });
  it("A shared profile leaves out the candidate's phone, email and agency notes", () => {
    const shared = publicProfile({ id: "c-new", name: "Ama Newcomer", age: 29, skills: "Cooking", phone: "0241111111", email: "ama@example.com", notes: "Private note" } as never);
    expect(JSON.stringify(shared)).not.toMatch(/0241111111|ama@example.com|Private note/);
    expect(shared.skills).toBe("Cooking");
  });
  it("An employer asks to interview a candidate from the shared page", async () => {
    render(<SharedShortlist token={"a".repeat(32)} data={{ title: "Cooks", note: null, job: null, agency: { name: "Prime Staffing", tagline: null, color: null, logo: null }, candidates: [{ id: "c-new", name: "Ama Newcomer", age: 29, hometown: "Kumasi", marital_status: null, children: null, years_experience: null, accommodation: null, skills: "Cooking", experience: null, photo: null }], decisions: [] }} />);
    fireEvent.click(screen.getByRole("button", { name: "Interview Ama Newcomer" }));
    await waitFor(() => expect(respondSharedShortlist).toHaveBeenCalledWith({ data: { token: "a".repeat(32), candidate_id: "c-new", decision: "interview", note: "" } }));
    expect(await screen.findByText(/You asked to interview Ama Newcomer/)).toBeTruthy();
  });
});

describe("Employer-approved candidates are recorded as hired", () => {
  it("The agency register shows an approved candidate in the Hired list with a Hired status", () => {
    open([{ id: "c-hired", name: "Ama Hired", stage: "placed", created_at: "2026-12-22T10:00:00Z" } as Rec]);
    fireEvent.click(screen.getByRole("button", { name: "Hired (1)" }));
    const register = within(screen.getByRole("table", { name: "Candidate register" }));
    const row = register.getByText("Ama Hired").closest("tr");
    if (!row) throw new Error("Hired candidate row not found");
    expect(within(row).getByText("Hired", { exact: true })).toBeTruthy();
  });
  it("The employer's approval control clearly says that it hires the candidate", async () => {
    render(<SharedShortlist token={"a".repeat(32)} data={{ title: "Cooks", note: null, job: null, agency: { name: "Prime Staffing", tagline: null, color: null, logo: null }, candidates: [{ id: "c-new", name: "Ama Newcomer", age: 29, hometown: "Kumasi", marital_status: null, children: null, years_experience: null, accommodation: null, skills: "Cooking", experience: null, photo: null }], decisions: [] }} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve & hire Ama Newcomer" }));
    await waitFor(() => expect(respondSharedShortlist).toHaveBeenCalledWith({ data: { token: "a".repeat(32), candidate_id: "c-new", decision: "approve", note: "" } }));
    expect(await screen.findByText(/You approved and hired Ama Newcomer/)).toBeTruthy();
  });
});

describe("Agencies share customer-named links that open the correct candidate review", () => {
  const clients = [{ id: "client-one", name: "Harbour Hotel" }] as Rec[];
  function share() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><SendToEmployer candidates={[{ id: "c-one", name: "Alex Cook" } as Rec]} clients={clients} jobs={[]} jobId="" agency="Example Agency" onClose={() => {}} /></QueryClientProvider>);
  }
  it("A recruiter choosing a hiring company gets its name in the link and WhatsApp message", async () => {
    share();
    fireEvent.change(screen.getByRole("combobox", { name: "Hiring company" }), { target: { value: "client-one" } });
    expect((screen.getByRole("textbox", { name: "Customer name in link" }) as HTMLInputElement).value).toBe("harbour-hotel");
    fireEvent.click(screen.getByRole("button", { name: "Create employer link" }));
    const url = `https://knlmall.knltechnologies.com/shortlist/harbour-hotel/${"a".repeat(32)}`;
    expect((await screen.findByRole("textbox", { name: "Employer link" }) as HTMLInputElement).value).toBe(url);
    expect(decodeURIComponent(screen.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href")!)).toContain(url);
    expect(createShortlist).toHaveBeenCalledWith({ data: expect.objectContaining({ client_id: "client-one", customer_slug: "harbour-hotel" }) });
  });
  it("A recruiter can customise the customer name before sharing the review", async () => {
    share();
    fireEvent.change(screen.getByRole("textbox", { name: "Customer name in link" }), { target: { value: "Harbour Suites" } });
    fireEvent.click(screen.getByRole("button", { name: "Create employer link" }));
    expect((await screen.findByRole("textbox", { name: "Employer link" }) as HTMLInputElement).value).toContain(`/shortlist/harbour-suites/${"a".repeat(32)}`);
    expect(createShortlist).toHaveBeenCalledWith({ data: expect.objectContaining({ customer_slug: "harbour-suites" }) });
  });
  it("A recruiter reopening sent reviews sees the saved customer name rather than a renamed company", async () => {
    vi.mocked(listShortlists).mockResolvedValueOnce([{ id: "l-one", token: "a".repeat(32), title: "Cooks", client_id: "client-one", customer_slug: "original-hotel", candidate_ids: [], expires_at: "2099-01-01", created_at: "2026-12-22", decisions: [] }]);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><SentShortlists candidates={[]} clients={clients} /></QueryClientProvider>);
    expect((await screen.findByRole("link", { name: "Preview" })).getAttribute("href")).toBe(`https://knlmall.knltechnologies.com/shortlist/original-hotel/${"a".repeat(32)}`);
  });
});
