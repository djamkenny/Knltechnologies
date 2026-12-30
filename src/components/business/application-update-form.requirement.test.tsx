// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApplicationUpdateForm } from "../../routes/application-update.$token";

const { submitApplicationUpdate } = vi.hoisted(() => ({
  submitApplicationUpdate: vi.fn(async (..._args: unknown[]) => ({ ok: true as const })),
}));

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/recruit.functions", () => ({
  getPublicApplicationUpdate: vi.fn(),
  submitApplicationUpdate,
}));

afterEach(cleanup);

describe("Applicant application correction form", () => {
  it("shows staff instructions and submits only the requested correction", async () => {
    render(
      <ApplicationUpdateForm
        token="00000000-0000-4000-8000-000000000001"
        update={{
          title: "Customer service application",
          candidate_name: "Ama Applicant",
          agency_name: "CareerEdu Personnel",
          instructions: "Please add the dates for your last two jobs.",
          expires_at: "2027-01-13T12:00:00.000Z",
          fields: [
            {
              id: "experience",
              label: "Work experience",
              type: "textarea",
              required: true,
            },
          ],
          answers: { experience: "Customer service" },
        }}
      />,
    );

    expect(screen.getByRole("region", { name: "Update instructions" }).textContent).toContain(
      "Please add the dates for your last two jobs.",
    );
    const experience = screen.getByLabelText(/^Work experience/);
    expect((experience as HTMLTextAreaElement).value).toBe("Customer service");
    fireEvent.change(experience, {
      target: { value: "Customer service, 2022 to 2025" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit corrected application" }));

    await waitFor(() => expect(submitApplicationUpdate).toHaveBeenCalledTimes(1));
    const request = submitApplicationUpdate.mock.calls[0]?.[0] as { data: FormData };
    expect(JSON.parse(String(request.data.get("payload")))).toEqual({
      token: "00000000-0000-4000-8000-000000000001",
      answers: { experience: "Customer service, 2022 to 2025" },
      website: "",
    });
    expect(await screen.findByText("Application updated")).toBeTruthy();
  });
});
