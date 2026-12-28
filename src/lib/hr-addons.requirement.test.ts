import { describe, it, expect } from "vitest";
import { activeAddons, renewedUntil } from "./hr-addons";

describe("HR add-ons work only after they are paid for", () => {
  const now = new Date("2026-12-11T00:00:00Z");
  it("An agency with an unpaid add-on purchase does not get the feature", () => {
    expect(activeAddons([{ addon: "marketing", status: "pending", active_until: "2027-01-10T00:00:00Z" }], now)).toEqual({});
  });
  it("An agency whose paid add-on has expired loses the feature", () => {
    expect(activeAddons([{ addon: "reports", status: "paid", active_until: "2026-12-01T00:00:00Z" }], now)).toEqual({});
  });
  it("An agency with a paid, unexpired add-on gets the feature", () => {
    expect(activeAddons([{ addon: "payroll", status: "paid", active_until: "2027-01-10T00:00:00Z" }], now)).toEqual({ payroll: "2027-01-10T00:00:00Z" });
  });
  it("Renewing early adds 30 days after the current end date", () => {
    expect(renewedUntil("2026-12-20T00:00:00.000Z", now)).toBe("2027-01-19T00:00:00.000Z");
  });
});
