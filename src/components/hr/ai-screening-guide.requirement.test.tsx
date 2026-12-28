// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { streamResponse } from "@lovable.dev/ai-gateway";
import { AiPanel } from "./candidate-pipeline";
import { getScreeningGuide, saveScreeningRules, uploadScreeningGuide } from "@/lib/hr-shortlist.functions";
import { screenApplicants } from "@/lib/hr-shortlist.server";

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/hr-shortlist.functions", () => ({
  getCandidateFiles: vi.fn(async () => []), setCandidateStage: vi.fn(), screenCandidates: vi.fn(), shortlistTop: vi.fn(), createShortlist: vi.fn(), listShortlists: vi.fn(async () => []), deleteShortlist: vi.fn(),
  getScreeningGuide: vi.fn(), saveScreeningRules: vi.fn(async () => ({ ok: true })), uploadScreeningGuide: vi.fn(async () => ({ ok: true })), deleteScreeningGuide: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/ai-routing.server", () => ({ resolveOwnText: vi.fn(async () => null), ownChatWith: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ GatewayError: class extends Error {}, streamResponse: vi.fn() }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function openPanel(guide: { owner: boolean; rules: string; documents: { id: string; name: string; mime_type: string; size_bytes: number; created_at: string }[] }) {
  vi.mocked(getScreeningGuide).mockResolvedValue(guide);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><AiPanel candidates={[]} jobId="" active loading={false} /></QueryClientProvider>);
}
const doc = { id: "g1", name: "Screening checklist.pdf", mime_type: "application/pdf", size_bytes: 2000, created_at: "2026-12-18T00:00:00Z" };

describe("AI screening follows the agency's own screening guide", () => {
  it("The agency owner saves written screening rules for the AI to follow", async () => {
    openPanel({ owner: true, rules: "", documents: [] });
    fireEvent.click(await screen.findByRole("button", { name: "Add screening guide" }));
    const dialog = screen.getByRole("dialog", { name: "Screening guide" });
    fireEvent.change(within(dialog).getByLabelText("Written screening rules"), { target: { value: "Drivers need a valid licence." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save rules" }));
    await waitFor(() => expect(saveScreeningRules).toHaveBeenCalledWith({ data: { rules: "Drivers need a valid licence." } }));
  });

  it("The agency owner uploads a screening document for the AI to read", async () => {
    openPanel({ owner: true, rules: "", documents: [] });
    fireEvent.click(await screen.findByRole("button", { name: "Add screening guide" }));
    const file = new File(["%PDF"], "Screening checklist.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText(/Upload screening document/), { target: { files: [file] } });
    await waitFor(() => expect(uploadScreeningGuide).toHaveBeenCalled());
    expect((vi.mocked(uploadScreeningGuide).mock.calls[0]![0] as { data: FormData }).data.get("file")).toBe(file);
  });

  it("A recruiter can read the screening guide but cannot change it", async () => {
    openPanel({ owner: false, rules: "Drivers need a valid licence.", documents: [doc] });
    expect(await screen.findByText(/AI is trained on your screening guide: 1 document and your written rules/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View screening guide" }));
    const dialog = screen.getByRole("dialog", { name: "Screening guide" });
    expect(within(dialog).getByText("Screening checklist.pdf")).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "Save rules" })).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Remove Screening checklist.pdf" })).toBeNull();
    expect(within(dialog).queryByLabelText(/Upload screening document/)).toBeNull();
  });

  it("The AI receives the agency's written rules and screening document with every applicant it scores", async () => {
    vi.mocked(streamResponse).mockResolvedValue((async function* () { yield { type: "response.output_text.delta", delta: JSON.stringify({ results: [{ ref: "a1", score: 82, reason: "Meets the guide.", action: "shortlist" }] }) }; })() as never);
    const results = await screenApplicants([{ ref: "a1", job: "Driver", requirements: "", application: "Skills: driving" }], { rules: "Drivers need a valid licence.", texts: [{ name: "Red flags.txt", text: "No referee means reject." }], pdfs: [{ filename: "guide-1.pdf", name: "Screening checklist.pdf", data: "UERG" }] });
    expect(results).toEqual([{ ref: "a1", score: 82, reason: "Meets the guide.", action: "shortlist" }]);
    const sent = JSON.stringify(vi.mocked(streamResponse).mock.calls[0]![0]);
    expect(sent).toContain("Drivers need a valid licence.");
    expect(sent).toContain("No referee means reject.");
    expect(sent).toContain("data:application/pdf;base64,UERG");
  });
});
