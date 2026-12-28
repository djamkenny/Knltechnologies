// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PlanGate } from "./hr-plan";
import { payHrPlan } from "@/lib/hr-plan.functions";

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/hr-plan.functions", () => ({ payHrPlan: vi.fn(async () => ({ url: "#checkout" })), verifyHrPlan: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const locked = { active: false, until: null, price: 600 };
const show = (owner: boolean) => render(<QueryClientProvider client={new QueryClient()}><PlanGate plan={locked} owner={owner} agency="Bright Staffing" onSignOut={() => undefined} /></QueryClientProvider>);

describe("An agency's workspace works only while its GHS 600 monthly plan is paid", () => {
  it("The owner of an unpaid agency sees a locked screen and can start the GHS 600 Mobile Money payment", async () => {
    show(true);
    expect(screen.getByRole("heading", { name: "Activate your agency workspace" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pay GHS 600 with Mobile Money" }));
    await waitFor(() => expect(payHrPlan).toHaveBeenCalledTimes(1));
  });
  it("A recruiter of an unpaid agency is told to ask the owner and has no pay button", () => {
    show(false);
    expect(screen.getByText(/ask your agency owner to pay/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pay GHS/ })).toBeNull();
  });
});
