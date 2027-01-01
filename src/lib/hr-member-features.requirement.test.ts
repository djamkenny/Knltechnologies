import { describe, expect, it } from "vitest";
import { memberHasFeature } from "./hr";

describe("HR member feature access", () => {
  it("allows an employee only the page enabled by their agency owner", () => {
    expect(memberHasFeature("employee", ["candidates"], "candidates")).toBe(true);
    expect(memberHasFeature("employee", ["candidates"], "forms")).toBe(false);
  });

  it("keeps the employee role defaults when no custom page list is saved", () => {
    expect(memberHasFeature("employee", null, "placement")).toBe(true);
    expect(memberHasFeature("employee", null, "candidates")).toBe(false);
  });

  it("includes the Records workspace for recruiters but leaves employee access opt-in", () => {
    expect(memberHasFeature("recruiter", null, "records")).toBe(true);
    expect(memberHasFeature("employee", null, "records")).toBe(false);
  });
});
