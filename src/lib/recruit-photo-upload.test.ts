import { describe, expect, it } from "vitest";
import { isPhotoUploadField, isPhotoUploadMimeType, photoUploadCount } from "./recruit";

describe("recruit form photo uploads", () => {
  it("recognizes the two-photo question and requires two files", () => {
    const field = { id: "full_body_pictures", label: "Two full-body sized pictures of yourself", type: "file" as const };

    expect(isPhotoUploadField(field)).toBe(true);
    expect(photoUploadCount(field)).toBe(2);
  });

  it("accepts PNG and JPEG image MIME types only for photo questions", () => {
    expect(isPhotoUploadMimeType("image/png")).toBe(true);
    expect(isPhotoUploadMimeType("image/jpeg")).toBe(true);
    expect(isPhotoUploadMimeType("image/webp")).toBe(false);
    expect(isPhotoUploadMimeType("application/pdf")).toBe(false);
  });

  it("does not treat a CV upload as a photo question", () => {
    const field = { id: "cv", label: "Upload your CV", type: "file" as const };

    expect(isPhotoUploadField(field)).toBe(false);
    expect(photoUploadCount(field)).toBe(1);
  });
});
