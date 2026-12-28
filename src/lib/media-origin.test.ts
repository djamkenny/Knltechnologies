import { test } from "node:test";
import assert from "node:assert/strict";
import { publicMediaUrl } from "./media-origin";

test("legacy media links point at the live site", () => {
  assert.equal(publicMediaUrl("https://knlmall.knltechnologies.com/api/public/store-image/a/b.mp4", "PLACEHOLDER"), "https://oasis-lead-signal-priority.lovable.app/api/public/store-image/a/b.mp4");
  assert.equal(publicMediaUrl("/api/public/x.jpg"), "https://oasis-lead-signal-priority.lovable.app/api/public/x.jpg");
});
