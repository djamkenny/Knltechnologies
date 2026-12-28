import { test } from "node:test";
import assert from "node:assert/strict";
import { mayCreateWorkspace } from "./workspace.server";

test("a team worker's login never creates a client account", () => {
  assert.equal(mayCreateWorkspace({ isAdmin: false, isWorker: true }), false);
});

test("an invited-but-not-yet-joined worker is still staff", () => {
  assert.equal(mayCreateWorkspace({ isAdmin: false, isWorker: true, force: false }), false);
});

test("a merchant who is also staff keeps the account an admin approved", () => {
  assert.equal(mayCreateWorkspace({ isAdmin: false, isWorker: true, force: true }), true);
});

test("an ordinary merchant login still gets its own workspace", () => {
  assert.equal(mayCreateWorkspace({ isAdmin: false, isWorker: false }), true);
});

test("an administrator never gets a client account", () => {
  assert.equal(mayCreateWorkspace({ isAdmin: true, isWorker: false }), false);
  assert.equal(mayCreateWorkspace({ isAdmin: true, isWorker: true, force: true }), false);
});
