import { test } from "node:test";
import assert from "node:assert/strict";
import { reelCommentSchema, guestReelCommentSchema, reelLikeSchema, reelShareUrl } from "./reel-interaction-rules";
const reel_id = "d4e54b99-85b9-45ef-b46d-bfe9ac059f30";
test("comments reject whitespace-only input", () => {
  assert.equal(reelCommentSchema.safeParse({ reel_id, body: "   " }).success, false);
});
test("comments enforce the 1000-character limit", () => {
  assert.equal(reelCommentSchema.safeParse({ reel_id, body: "x".repeat(1001) }).success, false);
  assert.equal(reelCommentSchema.parse({ reel_id, body: "x".repeat(1000) }).body.length, 1000);
});
test("sharing targets the individual reel on the custom domain", () => {
  assert.equal(reelShareUrl(reel_id), `https://knlmall.knltechnologies.com/reels?reel=${reel_id}`);
});
test("visitors can comment without an account or name", () => {
  assert.deepEqual(guestReelCommentSchema.parse({ reel_id, body: "Nice work!" }), { reel_id, body: "Nice work!", author_name: "", website: "" });
});
test("visitor comments reject filled spam traps", () => {
  assert.equal(guestReelCommentSchema.safeParse({ reel_id, body: "Hello", website: "spam" }).success, false);
});
test("visitors can like and unlike without account details", () => {
  assert.deepEqual(reelLikeSchema.parse({ reel_id, liked: true }), { reel_id, liked: true });
  assert.deepEqual(reelLikeSchema.parse({ reel_id, liked: false }), { reel_id, liked: false });
});