import { describe, expect, it } from "vitest";
import { applicationFollowUpMessage, appointmentFollowUpMessage } from "./candidate-followup";

describe("candidate follow-up messages", () => {
  it("includes the job when confirming an application", () => {
    const message = applicationFollowUpMessage("Alex", "CareerEdu", "Care Assistant");
    expect(message).toContain("Hello Alex");
    expect(message).toContain("application for Care Assistant");
  });

  it("includes appointment logistics and preparation", () => {
    const message = appointmentFollowUpMessage({
      candidateName: "Alex",
      agencyName: "CareerEdu",
      kind: "screening",
      scheduledAt: "2026-12-30T12:00:00.000Z",
      location: "CareerEdu office, Accra",
      preparation: "Bring your CV and national ID.",
    });
    expect(message).toContain("Appointment: screening");
    expect(message).toContain("CareerEdu office, Accra");
    expect(message).toContain("Bring your CV and national ID.");
  });
});
