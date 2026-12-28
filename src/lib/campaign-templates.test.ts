import { test } from "node:test";
import assert from "node:assert/strict";
import { expandTemplate } from "./campaign-templates";

test("48-hour onboarding pack finishes within two days", () => {
  const rows = expandTemplate("onboarding_48h", "2026-11-02", "Ama");
  assert.equal(rows.map((r) => r.due_date).sort().at(-1), "2026-11-04");
  assert.ok(rows.every((r) => r.assignee === "Ama" && r.status === "backlog"));
});
test("weekly sprint schedules 5 posts", () => {
  assert.ok(expandTemplate("weekly_social", "2026-11-02", null).some((r) => r.title.includes("5 posts")));
});
test("unknown template is rejected", () => {
  assert.throws(() => expandTemplate("nope", "2026-11-02", null));
});
