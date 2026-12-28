import { test } from "node:test";
import assert from "node:assert/strict";
import { approvedTaskHistory } from "./team-task-history";

test("older admin-approved tasks remain in history without a recent-task cutoff", () => {
  const tasks = Array.from({ length: 60 }, (_, i) => ({ id: `open-${i}`, status: "backlog", updated_at: "2026-11-17" }));
  tasks.push({ id: "old-approved", status: "done", updated_at: "2026-10-01" });
  assert.deepEqual(approvedTaskHistory(tasks).map((t) => t.id), ["old-approved"]);
});

test("history contains signed-off tasks only, newest approval first", () => {
  assert.deepEqual(approvedTaskHistory([
    { id: "old", status: "done", updated_at: "2026-10-01" },
    { id: "waiting", status: "internal_review", updated_at: "2026-11-17" },
    { id: "new", status: "done", updated_at: "2026-11-14" },
  ]).map((t) => t.id), ["new", "old"]);
});