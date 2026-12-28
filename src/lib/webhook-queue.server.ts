/**
 * Server-only queued publishing for the social webhook.
 *
 * Every inbound webhook is recorded in `webhook_deliveries` (service-role
 * only). Publishing runs immediately; when Meta fails with a *transient*
 * error (rate limit, timeout, 5xx, network blip) the delivery stays queued
 * and is retried with exponential backoff instead of failing the webhook.
 */

export type DeliveryStatus = "queued" | "processing" | "succeeded" | "failed" | "dead";

export interface DeliveryPayload {
  message: string;
  link?: string | null;
  imageUrl?: string | null;
  postId?: string | null;
}

export interface LogEntry {
  at: string;
  attempt: number;
  stage: string;
  detail: string;
  transient?: boolean;
}

export interface PlatformOutcome {
  ok: boolean;
  detail: string;
  url: string | null;
}

export const MAX_ATTEMPTS = 5;

/** Backoff schedule in seconds: 30s, 2m, 8m, 30m, 2h. */
const BACKOFF_SECONDS = [30, 120, 480, 1800, 7200];

export function backoffFor(attempt: number): number {
  return BACKOFF_SECONDS[Math.min(attempt, BACKOFF_SECONDS.length - 1)] ?? 7200;
}

const TRANSIENT_PATTERNS = [
  /rate limit/i,
  /too many/i,
  /temporar/i,
  /timed? ?out/i,
  /timeout/i,
  /try again/i,
  /please retry/i,
  /unknown error/i,
  /service unavailable/i,
  /internal server error/i,
  /bad gateway/i,
  /fetch failed/i,
  /network/i,
  /aborted/i,
  /socket/i,
  /econn/i,
  /still processing/i,
  /reduce the amount of data/i,
  /graph responded 5\d\d/i,
  /\(#(1|2|4|17|32|341|368)\)/,
];

/** Heuristic: should this failure be retried, or is it permanent? */
export function isTransient(detail: string): boolean {
  const text = (detail ?? "").trim();
  if (!text) return true;
  if (/invalid|expired|logged out|permission|not authorized|no longer valid|oauth/i.test(text)) {
    return false;
  }
  return TRANSIENT_PATTERNS.some((re) => re.test(text));
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface DeliveryRow {
  id: string;
  source: string;
  post_id: string | null;
  payload: Record<string, unknown>;
  platforms: string[];
  status: DeliveryStatus;
  attempts: number;
  max_attempts: number;
  next_attempt_at: string;
  last_error: string | null;
  results: Record<string, PlatformOutcome>;
  log: LogEntry[];
  created_at: string;
  updated_at: string;
}

export async function enqueueDelivery(input: {
  source: string;
  postId: string | null;
  payload: Record<string, unknown>;
  platforms: string[];
}): Promise<string | null> {
  const db = await admin();
  const { data, error } = await db
    .from("webhook_deliveries")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .insert({
      source: input.source,
      post_id: input.postId,
      payload: input.payload,
      platforms: input.platforms,
      status: "processing",
      max_attempts: MAX_ATTEMPTS,
      log: [
        {
          at: new Date().toISOString(),
          attempt: 0,
          stage: "received",
          detail: `Accepted payload for ${input.platforms.join(", ") || "no platforms"}.`,
        },
      ],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any)
    .select("id")
    .maybeSingle();

  if (error) return null;
  return (data as { id?: string } | null)?.id ?? null;
}

/**
 * Run one publish attempt for a delivery and persist the outcome.
 * Returns the resulting status so callers can shape the HTTP response.
 */
export async function runDeliveryAttempt(row: DeliveryRow): Promise<{
  status: DeliveryStatus;
  results: Record<string, PlatformOutcome>;
  retryAt: string | null;
  log: LogEntry[];
}> {
  const db = await admin();
  const attempt = row.attempts + 1;
  const log: LogEntry[] = Array.isArray(row.log) ? [...row.log] : [];
  const results: Record<string, PlatformOutcome> = { ...(row.results ?? {}) };

  const push = (stage: string, detail: string, transient?: boolean) => {
    log.push({ at: new Date().toISOString(), attempt, stage, detail, ...(transient !== undefined ? { transient } : {}) });
  };

  const payload = row.payload as {
    message?: string;
    link?: string | null;
    image_url?: string | null;
  };

  const { loadMetaSettings, META_NOT_CONFIGURED } = await import("@/lib/meta-settings.server");
  const settings = await loadMetaSettings();

  if (!settings || !settings.longLivedToken) {
    push("config", META_NOT_CONFIGURED, true);
  } else {
    const { publishToFacebookPage, publishToInstagram } = await import("@/lib/meta-publish.server");
    const targets = row.platforms.length ? row.platforms : ["facebook", "instagram"];

    for (const platform of targets) {
      if (results[platform]?.ok) continue; // already delivered on an earlier attempt

      push(`${platform}:request`, `POST Meta Graph publish for ${platform}.`);
      let outcome: PlatformOutcome;
      if (platform === "facebook") {
        outcome = settings.facebookPageId
          ? await publishToFacebookPage(settings.facebookPageId, settings.longLivedToken, {
              message: payload.message ?? "",
              link: payload.link ?? null,
              imageUrl: payload.image_url ?? null,
            })
          : { ok: false, detail: "No Facebook Page ID is configured.", url: null };
      } else if (platform === "instagram") {
        outcome = settings.instagramUserId
          ? await publishToInstagram(settings.instagramUserId, settings.longLivedToken, {
              message: payload.message ?? "",
              imageUrl: payload.image_url ?? null,
            })
          : { ok: false, detail: "No Instagram account ID is configured.", url: null };
      } else {
        outcome = { ok: false, detail: `Unsupported platform "${platform}".`, url: null };
      }

      results[platform] = outcome;
      push(
        `${platform}:response`,
        outcome.detail + (outcome.url ? ` → ${outcome.url}` : ""),
        outcome.ok ? undefined : isTransient(outcome.detail),
      );
    }
  }

  const targets = row.platforms.length ? row.platforms : ["facebook", "instagram"];
  const pending = targets.filter((p) => !results[p]?.ok);
  const allOk = pending.length === 0;

  const retryable =
    !allOk &&
    attempt < row.max_attempts &&
    (!settings || !settings.longLivedToken ||
      pending.some((p) => isTransient(results[p]?.detail ?? "")));

  let status: DeliveryStatus = allOk ? "succeeded" : retryable ? "queued" : "failed";
  if (!allOk && !retryable && attempt >= row.max_attempts) status = "dead";

  const retryAt = retryable
    ? new Date(Date.now() + backoffFor(attempt - 1) * 1000).toISOString()
    : null;

  if (retryAt) push("retry", `Scheduled retry #${attempt + 1} at ${retryAt}.`, true);

  const lastError = allOk
    ? null
    : pending.map((p) => `${p}: ${results[p]?.detail ?? "no response"}`).join(" | ") || null;

  await db
    .from("webhook_deliveries")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .update({
      status,
      attempts: attempt,
      results,
      log: log.slice(-80),
      last_error: lastError,
      next_attempt_at: retryAt ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any)
    .eq("id", row.id);

  return { status, results, retryAt, log };
}

/** Process every delivery whose retry time has come. Used by the worker route. */
export async function processDueDeliveries(limit = 10): Promise<{
  processed: number;
  succeeded: number;
  requeued: number;
  failed: number;
}> {
  const db = await admin();
  const { data } = await db
    .from("webhook_deliveries")
    .select("*")
    .eq("status", "queued")
    .lte("next_attempt_at", new Date().toISOString())
    .order("next_attempt_at", { ascending: true })
    .limit(limit);

  const rows = (data ?? []) as unknown as DeliveryRow[];
  let succeeded = 0;
  let requeued = 0;
  let failed = 0;

  for (const row of rows) {
    const res = await runDeliveryAttempt(row);
    if (res.status === "succeeded") succeeded += 1;
    else if (res.status === "queued") requeued += 1;
    else failed += 1;
  }

  return { processed: rows.length, succeeded, requeued, failed };
}

export async function getDelivery(id: string): Promise<DeliveryRow | null> {
  const db = await admin();
  const { data } = await db.from("webhook_deliveries").select("*").eq("id", id).maybeSingle();
  return (data as unknown as DeliveryRow) ?? null;
}

export async function listDeliveries(limit = 40): Promise<DeliveryRow[]> {
  const db = await admin();
  const { data } = await db
    .from("webhook_deliveries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as unknown as DeliveryRow[];
}
