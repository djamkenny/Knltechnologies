import { test } from "node:test";
import assert from "node:assert/strict";
import { paymentMatches, paymentReturnUrl } from "./payment-rules";
import { studioOwnKeyPass } from "./studio-credits";

test("Studio $10 USD pass requires a paid 1000-cent USD transaction", () => {
  const pass = { amount: 10, currency: "USD" };
  assert.equal(studioOwnKeyPass.price, 10);
  assert.equal(studioOwnKeyPass.days, 30);
  assert.equal(paymentMatches(pass, { amount: 1000, currency: "usd", paid: true }), true);
  assert.equal(paymentMatches(pass, { amount: 999, currency: "usd", paid: true }), false);
  assert.equal(paymentMatches(pass, { amount: 1000, currency: "GHS", paid: true }), false);
  assert.equal(paymentMatches(pass, { amount: 1000, currency: "usd", paid: false }), false);
});
test("Payment return stays on the current origin and preserves Studio account selection", () => {
  const origin = "https://knlmall.knltechnologies.com";
  assert.equal(paymentReturnUrl(`${origin}/studio?s=account&reference=old`, origin, "sc_new"), `${origin}/studio?s=account&reference=sc_new`);
  assert.throws(() => paymentReturnUrl("https://example.com/", origin));
});