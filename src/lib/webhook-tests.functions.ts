import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

export interface DeliveryView {
  id: string;
  source: string;
  post_id: string | null;
  platforms: string[];
  status: string;
  attempts: number;
  max_attempts: number;
  next_attempt_at: string;
  last_error: string | null;
  results: Record<string, { ok: boolean; detail: string; url: string | null }>;
  log: { at: string; attempt: number; stage: string; detail: string; transient?: boolean }[];
  payload: string;
  created_at: string;
  updated_at: string;
}

export interface WebhookTestResult {
  request: { url: string; method: string; headers: Record<string, string>; body: string };
  response: { status: number; ok: boolean; headers: Record<string, string>; body: string; ms: number };
  delivery_id: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toView(row: any): DeliveryView {
  return {
    id: row.id,
    source: row.source,
    post_id: row.post_id ?? null,
    platforms: row.platforms ?? [],
    status: row.status,
    attempts: row.attempts,
    max_attempts: row.max_attempts,
    next_attempt_at: row.next_attempt_at,
    last_error: row.last_error ?? null,
    results: row.results ?? {},
    log: row.log ?? [],
    payload: JSON.stringify(row.payload ?? {}, null, 2),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** Admin-only: recent webhook deliveries with their full attempt log. */
export const listWebhookDeliveries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<DeliveryView[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { listDeliveries } = await import("@/lib/webhook-queue.server");
    const rows = await listDeliveries(40);
    return rows.map(toView);
  });

const testSchema = z.object({
  message: z.string().trim().min(1, "Add a message to send.").max(10000),
  link: z.string().trim().max(2000).optional().or(z.literal("")),
  image_url: z.string().trim().max(2000).optional().or(z.literal("")),
  platforms: z.array(z.enum(["facebook", "instagram"])).min(1, "Pick at least one platform."),
  dry_run: z.boolean().default(true),
});

/** Admin-only: POST a sample payload to the live webhook and log both sides. */
export const sendWebhookTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => testSchema.parse(data))
  .handler(async ({ data, context }): Promise<WebhookTestResult> => {
    await requireAdminScope(context.supabase, context.userId);

    const { getRequest } = await import("@tanstack/react-start/server");
    const incoming = getRequest();
    const base =
      (process.env["PUBLIC_APP_URL"] ?? "").replace(/\/+$/, "") ||
      new URL(incoming.url).origin;
    const url = `${base}/api/public/social-webhook`;

    const body = JSON.stringify({
      source: "admin-test",
      message: data.message,
      link: data.link || null,
      image_url: data.image_url || null,
      platforms: data.platforms,
      dry_run: data.dry_run,
      post_id: `test-${Date.now()}`,
    });

    const headers: Record<string, string> = {
      "content-type": "application/json",
      "x-engine-secret": process.env["ENGINE_WEBHOOK_SECRET"] ?? "",
    };
    const started = Date.now();

    let status = 0;
    let ok = false;
    let responseBody = "";
    const responseHeaders: Record<string, string> = {};

    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body,
        signal: AbortSignal.timeout(60_000),
      });
      status = res.status;
      ok = res.ok;
      res.headers.forEach((v, k) => {
        responseHeaders[k] = v;
      });
      responseBody = await res.text();
    } catch (err) {
      responseBody = `Request failed: ${(err as Error).message}`;
    }

    let deliveryId: string | null = null;
    try {
      deliveryId = (JSON.parse(responseBody) as { delivery_id?: string }).delivery_id ?? null;
    } catch {
      deliveryId = null;
    }

    return {
      request: { url, method: "POST", headers, body },
      response: { status, ok, headers: responseHeaders, body: responseBody, ms: Date.now() - started },
      delivery_id: deliveryId,
    };
  });

/** Admin-only: force a queued/failed delivery to run again right now. */
export const retryDelivery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<DeliveryView | null> => {
    await requireAdminScope(context.supabase, context.userId);
    const { getDelivery, runDeliveryAttempt } = await import("@/lib/webhook-queue.server");
    const row = await getDelivery(data.id);
    if (!row) return null;
    await runDeliveryAttempt(row);
    const fresh = await getDelivery(data.id);
    return fresh ? toView(fresh) : null;
  });

/** Admin-only: drain every delivery whose retry time has elapsed. */
export const drainWebhookQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { processDueDeliveries } = await import("@/lib/webhook-queue.server");
    return processDueDeliveries(10);
  });
