import { test } from "node:test";
import assert from "node:assert/strict";
import { workerProfileSchema, paymentDestination } from "./worker-profile";
const base = { full_name: "Test Worker", phone: "0500000000", location: "Accra", payment_method: "mtn_momo", account_name: "Test Worker", account_number: "0500000000" };
test("mobile money requires a recipient and valid destination", () => {
  assert.equal(workerProfileSchema.safeParse(base).success, true);
  assert.equal(workerProfileSchema.safeParse({ ...base, account_number: "" }).success, false);
  assert.equal(workerProfileSchema.safeParse({ ...base, account_name: "" }).success, false);
});
test("bank transfer requires bank and account details", () => {
  assert.equal(workerProfileSchema.safeParse({ ...base, payment_method: "bank" }).success, false);
  assert.equal(workerProfileSchema.safeParse({ ...base, payment_method: "bank", bank_name: "Test Bank" }).success, true);
});
test("cash clears obsolete bank and mobile payment data", () => {
  const p = workerProfileSchema.parse({ ...base, payment_method: "cash", bank_name: "Old bank" });
  assert.deepEqual(paymentDestination(p), { method: "cash", account_name: "", account_number: "", bank_name: "", bank_branch: "" });
});
test("worker input cannot supply another owner's identity", () => {
  assert.equal("user_id" in workerProfileSchema.parse({ ...base, user_id: "another-worker" }), false);
});