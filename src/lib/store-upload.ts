import { supabase } from "@/integrations/supabase/client";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Public read URL for an uploaded object (private bucket, served by our API). */
export function storeImageUrl(path: string) {
  return `/api/public/store-image/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** Upload one image to the caller's own folder in store-media. */
export async function uploadStoreImage(
  file: File,
): Promise<{ url: string; error: null } | { url: null; error: string }> {
  if (!file.type.startsWith("image/")) return { url: null, error: `${file.name} is not an image` };
  if (file.size > MAX_UPLOAD_BYTES)
    return { url: null, error: `${file.name} is larger than 10MB` };
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) return { url: null, error: "Sign in again to upload photos" };
  const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/${crypto.randomUUID()}.${ext || "jpg"}`;
  const { error } = await supabase.storage
    .from("store-media")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) return { url: null, error: `Upload failed: ${error.message}` };
  return { url: storeImageUrl(path), error: null };
}

export const MAX_MEDIA_BYTES = 50 * 1024 * 1024;

/** Upload your own photo or video (up to 50MB) to the caller's own folder. */
export async function uploadOwnMedia(
  file: File,
): Promise<{ url: string; kind: "image" | "video"; error: null } | { url: null; kind: null; error: string }> {
  const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
  if (!kind) return { url: null, kind: null, error: `${file.name} is not a photo or video` };
  if (file.size > MAX_MEDIA_BYTES) return { url: null, kind: null, error: `${file.name} is larger than 50MB` };
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) return { url: null, kind: null, error: "Sign in again to upload" };
  const ext = (file.name.split(".").pop() ?? (kind === "video" ? "mp4" : "jpg")).toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/${crypto.randomUUID()}.${ext || "bin"}`;
  const { error } = await supabase.storage.from("store-media").upload(path, file, { contentType: file.type, upsert: false });
  if (error) return { url: null, kind: null, error: `Upload failed: ${error.message}` };
  return { url: storeImageUrl(path), kind, error: null };
}
