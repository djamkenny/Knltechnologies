import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { validStripeSignature } from "./payment-signature.server";

test("Stripe requires an authentic unmodified webhook within five minutes", () => {
  const raw = '{"type":"checkout.session.completed"}';
  const signature = createHmac("sha256", "test-fixture-secret").update(`1000.${raw}`).digest("hex");
  const header = `t=1000,v1=${signature}`;
  assert.equal(validStripeSignature(raw, header, "test-fixture-secret", 1000), true);
  assert.equal(validStripeSignature(raw + " ", header, "test-fixture-secret", 1000), false);
  assert.equal(validStripeSignature(raw, header, "wrong-secret", 1000), false);
  assert.equal(validStripeSignature(raw, header, "test-fixture-secret", 1301), false);
  assert.equal(validStripeSignature(raw, "", "test-fixture-secret", 1000), false);
});