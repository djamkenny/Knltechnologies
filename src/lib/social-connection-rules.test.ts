import { test } from "node:test";
import assert from "node:assert/strict";
import { socialCallbackUrl, LINKEDIN_MEMBER_SCOPES } from "./social-connection-rules";

test("a remix without a configured domain returns to its own app", () => {
  assert.equal(socialCallbackUrl("facebook", undefined, "https://remixed-app.lovable.app"), "https://remixed-app.lovable.app/api/public/social/oauth/facebook");
});
test("a valid configured app URL supplies the callback origin", () => {
  assert.equal(socialCallbackUrl("instagram", "https://example.com/dashboard/", "https://preview.lovable.app"), "https://example.com/api/public/social/oauth/instagram");
});
test("invalid configured URLs cannot send authorization to another protocol", () => {
  assert.equal(socialCallbackUrl("linkedin", "javascript:alert(1)", "https://preview.lovable.app"), "https://preview.lovable.app/api/public/social/oauth/linkedin");
});
test("LinkedIn profile connections request only the three member permissions", () => {
  assert.deepEqual(LINKEDIN_MEMBER_SCOPES.split(" "), ["openid", "profile", "w_member_social"]);
});