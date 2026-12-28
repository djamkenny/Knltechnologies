/**
 * The engine endpoint the payload simulator fires at. Managed on the
 * Administration page only — the Setup page never exposes it.
 */
export const DEFAULT_ENGINE_TEST_URL =
  "https://knlsale.app.n8n.cloud/webhook/oasis-inbound-leads";

const KEY = "oasis-engine-endpoint";

export function getEngineEndpoint(): string {
  if (typeof window === "undefined") return DEFAULT_ENGINE_TEST_URL;
  return window.localStorage.getItem(KEY)?.trim() || DEFAULT_ENGINE_TEST_URL;
}

export function setEngineEndpoint(url: string) {
  if (typeof window === "undefined") return;
  const next = url.trim();
  if (next.length === 0 || next === DEFAULT_ENGINE_TEST_URL) {
    window.localStorage.removeItem(KEY);
  } else {
    window.localStorage.setItem(KEY, next);
  }
}
