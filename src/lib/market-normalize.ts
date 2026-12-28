/** Shared normalization + validation helpers for storefront forms. */

export type FieldErrors = Record<string, string>;

const URL_RE = /^https?:\/\/[^\s.]+\.[^\s]+$/i;

/**
 * Normalize a pasted link: trims, strips wrapping quotes/spaces, and adds
 * https:// when the user pasted a bare domain (example.com/path).
 * Returns "" for empty input, and the original trimmed value when it cannot
 * plausibly be a URL (so validation can report it).
 */
export function normalizeUrl(input: string): string {
  let v = (input ?? "").trim().replace(/^["'<]+|["'>]+$/g, "");
  if (!v) return "";
  v = v.replace(/\s+/g, "");
  if (/^\/(?!\/)/.test(v)) return v; // app-relative upload path
  if (/^https?:\/\//i.test(v)) {
    // fix common typos like https:/example.com
    return v.replace(/^(https?:)\/{1,}/i, "$1//");
  }
  if (/^\/\//.test(v)) return `https:${v}`;
  if (/^(www\.|[a-z0-9-]+\.[a-z]{2,})/i.test(v)) return `https://${v}`;
  return v;
}

export function isValidUrl(v: string): boolean {
  if (v.startsWith("/") && !v.startsWith("//")) return true;
  if (!URL_RE.test(v)) return false;
  try {
    new URL(v);
    return true;
  } catch {
    return false;
  }
}

export function normalizeHandle(input: string): string {
  return (input ?? "")
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface StoreFormInput {
  handle: string;
  display_name: string;
  tagline: string;
  bio: string;
  avatar_url: string;
  background_url: string;
  music_url: string;
  location: string;
  business_type?: string;
  google_script_url?: string;
}

const URL_FIELDS: { key: keyof StoreFormInput; label: string }[] = [
  { key: "avatar_url", label: "Profile picture link" },
  { key: "background_url", label: "Background image link" },
  { key: "music_url", label: "Music link" },
  { key: "google_script_url", label: "Order webhook URL" },
];

/** Normalizes a store form in place and returns per-field errors. */
export function normalizeStoreForm<T extends StoreFormInput>(
  form: T,
): { normalized: T; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const normalized = { ...form };

  normalized.handle = normalizeHandle(form.handle);
  normalized.display_name = form.display_name.trim();
  normalized.tagline = form.tagline.trim();
  normalized.location = form.location.trim();
  if (typeof form.business_type === "string") normalized.business_type = form.business_type.trim();

  if (!normalized.handle) errors["handle"] = "Pick a store handle (your @name).";
  else if (normalized.handle.length < 3) errors["handle"] = "Handle must be at least 3 characters.";
  else if (normalized.handle.length > 30) errors["handle"] = "Handle must be 30 characters or fewer.";

  if (!normalized.display_name) errors["display_name"] = "Add a display name for your store.";
  else if (normalized.display_name.length > 80)
    errors["display_name"] = "Display name must be 80 characters or fewer.";

  if (normalized.tagline.length > 140) errors["tagline"] = "Tagline must be 140 characters or fewer.";
  if (normalized.bio.length > 1200) errors["bio"] = "About must be 1200 characters or fewer.";
  if ((normalized.business_type?.length ?? 0) > 100)
    errors["business_type"] = "Business must be 100 characters or fewer.";

  for (const { key, label } of URL_FIELDS) {
    const value = normalizeUrl(String(form[key] ?? ""));
    (normalized[key] as string) = value;
    if (value && !isValidUrl(value))
      errors[key as string] = `${label} doesn't look like a web address — paste something like example.com/page.`;
  }

  return { normalized, errors };
}

/** Turns a Zod issue list into a field -> message map. */
export function issuesToFieldErrors(
  issues: { path: (string | number | symbol)[]; message: string }[],
): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "_");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
