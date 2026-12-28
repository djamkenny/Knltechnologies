import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { isNotFound, isRedirect } from "@tanstack/react-router";

const live = new Set(["glow-perfumes"]);
vi.mock("@/lib/market.functions", () => ({
  findStoreHandle: vi.fn(async ({ data }: { data: { handle: string } }) =>
    live.has(data.handle.toLowerCase()) ? data.handle.toLowerCase() : null,
  ),
}));

import { Route } from "@/routes/$brand";
import { RESERVED_STORE_LINKS, storeShortUrl } from "@/lib/store-link";

async function open(brand: string): Promise<unknown> {
  const loader = Route.options.loader as unknown as (ctx: { params: { brand: string } }) => Promise<unknown>;
  try {
    return await loader({ params: { brand } });
  } catch (e) {
    return e;
  }
}

describe("A store's short branded link opens its storefront", () => {
  it("A visitor opening the short link of a published store lands on that store", async () => {
    const result = await open("Glow-Perfumes");
    expect(isRedirect(result)).toBe(true);
    const options = (result as { options: { to: string; params: { handle: string } } }).options;
    expect(options.to).toBe("/market/$handle");
    expect(options.params).toEqual({ handle: "glow-perfumes" });
  });

  it("A visitor opening a short link no published store owns sees page not found", async () => {
    expect(isNotFound(await open("nobody-here"))).toBe(true);
  });

  it("A seller's shared store link is the short one on the main domain", () => {
    expect(storeShortUrl("glow-perfumes")).toBe("https://knlmall.knltechnologies.com/glow-perfumes");
  });

  it("A store named like an app page keeps its longer link so the link still opens the store", () => {
    expect(storeShortUrl("admin")).toBe("https://knlmall.knltechnologies.com/market/admin");
  });

  it("Every app page name is protected from being taken over by a store link", () => {
    const dir = (p: string) => readdirSync(fileURLToPath(new URL(p, import.meta.url)));
    const names = [...dir("../routes"), ...dir("../routes/_authenticated")]
      .map((f) => f.replace(/\.tsx?$/, "").split(".")[0]!.replace(/\[|\]/g, ""))
      .filter((n) => n && !n.startsWith("_") && !n.startsWith("$") && !/^[A-Z]/.test(n) && n !== "route");
    expect(names.filter((n) => !RESERVED_STORE_LINKS.has(n))).toEqual([]);
  });
});
