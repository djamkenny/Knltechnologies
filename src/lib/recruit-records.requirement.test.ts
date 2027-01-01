import { describe, expect, it } from "vitest";
import {
  appointmentWasAttended,
  candidateWasSentToInterview,
  classifyApplicationCandidate,
  classifyCandidateCategory,
} from "./recruit";

describe("automatic recruitment-record classification", () => {
  it("routes the agreed domestic and professional job categories", () => {
    expect(classifyCandidateCategory("Housekeeper")).toBe("domestic");
    expect(classifyCandidateCategory("Caregiver / Nanny")).toBe("domestic");
    expect(classifyCandidateCategory("Office / Admin")).toBe("professional");
    expect(classifyCandidateCategory("Construction")).toBe("professional");
  });

  it("leaves ambiguous, other, and missing categories unclassified", () => {
    for (const category of ["Driver", "Security", "Other", "", null, undefined]) {
      expect(classifyCandidateCategory(category)).toBe("unclassified");
    }
  });

  it("uses the application category before the linked vacancy and infers only from its title", () => {
    expect(classifyApplicationCandidate({
      applicationCategory: "Cook",
      jobCategory: "Office / Admin",
      jobTitle: "Office administrator",
    })).toBe("domestic");
    expect(classifyApplicationCandidate({ jobTitle: "Senior housekeeper" })).toBe("domestic");
    expect(classifyApplicationCandidate({ jobTitle: "Unrecognized role" })).toBe("unclassified");
  });
});

describe("attendance and interview record filters", () => {
  it("counts explicit attendance and completed appointment outcomes, but not no-shows", () => {
    expect(appointmentWasAttended("attended")).toBe(true);
    expect(appointmentWasAttended("passed")).toBe(true);
    expect(appointmentWasAttended("not_suitable")).toBe(true);
    expect(appointmentWasAttended("scheduled")).toBe(false);
    expect(appointmentWasAttended("no_show")).toBe(false);
  });

  it("shows candidates sent to an employer interview even when their stage has not changed", () => {
    expect(candidateWasSentToInterview("screening", ["employer_interview"])).toBe(true);
    expect(candidateWasSentToInterview("interview", [])).toBe(true);
    expect(candidateWasSentToInterview("screening", ["screening"])).toBe(false);
  });
});
