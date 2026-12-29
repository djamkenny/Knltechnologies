import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createClient } from "@supabase/supabase-js";

const agency = "00000000-0000-4000-8000-000000000002";
const payment = "00000000-0000-4000-8000-000000000009";
const reference = `hrp_${payment}`;
const DAY = 86400000;
const state = vi.hoisted(() => ({
  db: null as unknown,
  paid: [] as { status: string; active_until: string | null }[],
  freeAccess: false,
  pending: null as Record<string, unknown> | null,
  provider: null as Record<string, unknown> | null,
  writes: [] as Record<string, unknown>[],
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validator: (d: unknown) => unknown = (d) => d;
  const builder = { middleware: () => builder, inputValidator: (v: typeof validator) => { validator = v; return builder; }, handler: (h: (d: unknown) => unknown) => (input?: { data: unknown }) => h({ data: validator(input?.data), context: { userId: "00000000-0000-4000-8000-000000000001", claims: { email: "owner@agency.example" } } }) };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ get supabaseAdmin() { return state.db; } }));
vi.mock("@/lib/paystack-keys.server", () => ({ getPaystackSecret: async () => "test-secret" }));
import { saveSalaryFee } from "./hr-operations.functions";
import { startPlanCheckout } from "./hr-plan.server";
import { verifyHrPlan } from "./hr-plan.functions";

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
beforeEach(() => {
  state.paid = []; state.freeAccess = false; state.pending = null; state.provider = null; state.writes = [];
  state.db = createClient("https://agency.example.test", "public-test-key", { global: { fetch: async (url, init) => {
    const address = String(url);
    if (init?.body) { const row = JSON.parse(String(init.body)) as Record<string, unknown>; state.writes.push(row); return json([{ ...row, id: payment }]); }
    if (address.includes("hr_plan_payments")) return json(address.includes("select=*") ? state.pending : state.paid);
    if (address.includes("hr_members")) return json(null);
    if (address.includes("hr_agencies")) return json({ partner_id: agency, active: true, free_access: state.freeAccess });
    return json({ id: agency });
  } } });
  // Stand-in for Paystack's own record of the payment.
  vi.stubGlobal("fetch", async () => json({ status: true, data: state.provider }));
});
afterEach(() => { vi.unstubAllGlobals(); });

const fee = { employee_id: agency, period: "2026-12-01", salary: 2000, percentage: 10, paid: 0, collection_months: 1, agreement: "Agreed.", notes: "" };
const waiting = { id: payment, partner_id: agency, reference, status: "pending", amount: 600, currency: "GHS" };

describe("An agency's workspace requires a paid month or KnL-granted free access", () => {
  it("The owner of an agency that has never paid cannot record a salary fee", async () => {
    await expect(saveSalaryFee({ data: fee })).rejects.toThrow(/GHS 600/);
    expect(state.writes).toHaveLength(0);
  });
  it("The owner of an agency whose paid month ended yesterday cannot record a salary fee", async () => {
    state.paid = [{ status: "paid", active_until: new Date(Date.now() - DAY).toISOString() }];
    await expect(saveSalaryFee({ data: fee })).rejects.toThrow(/GHS 600/);
    expect(state.writes).toHaveLength(0);
  });
  it("The owner of an agency with a paid month still running can record a salary fee", async () => {
    state.paid = [{ status: "paid", active_until: new Date(Date.now() + DAY).toISOString() }];
    await saveSalaryFee({ data: fee });
    expect(state.writes).toHaveLength(1);
  });
  it("An agency with ongoing free access can use HR tools without a paid month", async () => {
    state.freeAccess = true;
    await saveSalaryFee({ data: fee });
    expect(state.writes).toHaveLength(1);
  });
  it("An agency with free access cannot accidentally start a paid checkout", async () => {
    state.freeAccess = true;
    await expect(startPlanCheckout(agency, agency, "owner@agency.example", "https://agency.example.test/hr"))
      .rejects.toThrow(/free access from KnL/i);
    expect(state.writes).toHaveLength(0);
  });
  it("A Mobile Money payment of GHS 100 does not switch the workspace on", async () => {
    state.pending = waiting; state.provider = { status: "success", amount: 10000, currency: "GHS" };
    expect((await verifyHrPlan({ data: { reference } })).paid).toBe(false);
    expect(state.writes).toHaveLength(0);
  });
  it("A Mobile Money payment that did not go through does not switch the workspace on", async () => {
    state.pending = waiting; state.provider = { status: "abandoned", amount: 60000, currency: "GHS" };
    expect((await verifyHrPlan({ data: { reference } })).paid).toBe(false);
    expect(state.writes).toHaveLength(0);
  });
  it("A confirmed GHS 600 Mobile Money payment switches the workspace on for 30 days", async () => {
    state.pending = waiting; state.provider = { status: "success", amount: 60000, currency: "GHS" };
    expect((await verifyHrPlan({ data: { reference } })).paid).toBe(true);
    expect(state.writes[0]?.["status"]).toBe("paid");
    const days = (new Date(String(state.writes[0]?.["active_until"])).getTime() - Date.now()) / DAY;
    expect(Math.round(days)).toBe(30);
  });
  it("An owner who pays 10 days early keeps those days and gets 30 more", async () => {
    state.paid = [{ status: "paid", active_until: new Date(Date.now() + 10 * DAY).toISOString() }];
    state.pending = waiting; state.provider = { status: "success", amount: 60000, currency: "GHS" };
    expect((await verifyHrPlan({ data: { reference } })).paid).toBe(true);
    const days = (new Date(String(state.writes[0]?.["active_until"])).getTime() - Date.now()) / DAY;
    expect(Math.round(days)).toBe(40);
  });
});
