/** Resolve callback URLs for this deployment rather than a copied project's domain. */
export function socialCallbackUrl(platform: string, configured: string | undefined, requestOrigin: string) {
  let base = requestOrigin;
  if (configured?.trim()) {
    try {
      const url = new URL(configured.trim());
      if (url.protocol === "https:") base = url.origin;
    } catch { /* Use the current app when configuration is missing or invalid. */ }
  }
  return `${base}/api/public/social/oauth/${encodeURIComponent(platform)}`;
}

/** LinkedIn member posting does not need restricted company-management permissions. */
export const LINKEDIN_MEMBER_SCOPES = "openid profile w_member_social";