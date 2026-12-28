import { describe, expect, it } from "vitest";
import { productionById, productionContext } from "./studio-productions";

describe("Users choose the type of Studio production", () => {
  it("A music video uses the supplied lyrics as the sung lines", () => {
    const ctx = productionContext("music_video", { lyrics: "Hold me close tonight" });
    expect(ctx).toContain("music video");
    expect(ctx).toContain("Hold me close tonight");
    expect(productionById("music_video").voice).toBe("sings");
  });
  it("Lyrics are ignored for a non-music production", () => {
    expect(productionContext("commercial", { lyrics: "la la" })).not.toContain("la la");
  });
  it("An unknown type falls back to a short film", () => {
    expect(productionById("nope").id).toBe("film");
  });
});
