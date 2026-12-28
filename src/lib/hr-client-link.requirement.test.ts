import { describe, expect, it, vi } from "vitest";
import { isNotFound, isRedirect } from "@tanstack/react-router";

vi.mock("@/lib/hr-shortlist.functions", () => ({
  getSharedShortlist: vi.fn(async ({ data }: { data: { token: string } }) => data.token === "a".repeat(32) ? { title: "Cooks" } : null),
}));
import { Route } from "@/routes/shortlist.$customer.$token";
import { Route as OriginalRoute } from "@/routes/shortlist.$token";

async function open(route: typeof Route | typeof OriginalRoute, params: { token: string; customer?: string }) {
  const loader = route.options.loader as unknown as (ctx: { params: typeof params }) => Promise<unknown>;
  try { return await loader({ params }); } catch (error) { return error; }
}

describe("Agencies share customer-named links that open the correct candidate review", () => {
  it("A customer opening their named link is redirected to the review matching its private code", async () => {
    const result = await open(Route, { customer: "harbour-hotel", token: "a".repeat(32) });
    expect(isRedirect(result)).toBe(true);
    expect((result as { options: unknown }).options).toMatchObject({ to: "/shortlist/$token", params: { token: "a".repeat(32) }, replace: true });
  });
  it("A customer with an expired or revoked review sees that the shortlist is not available", async () => {
    expect(isNotFound(await open(Route, { customer: "harbour-hotel", token: "b".repeat(32) }))).toBe(true);
  });
  it("A customer cannot open a review using only their company name without a valid private code", async () => {
    expect(isNotFound(await open(Route, { customer: "harbour-hotel", token: "not-a-private-code" }))).toBe(true);
  });
  it("An employer's original review link continues to open after customer-named links are added", async () => {
    expect(await open(OriginalRoute, { token: "a".repeat(32) })).toEqual({ title: "Cooks" });
  });
});