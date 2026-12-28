/**
 * Server-only bridge to the automated content pipeline.
 * The brief payload is POSTed to a dedicated automation webhook.
 */

export function contentEngineEndpoint(): string | null {
  const value = process.env["CONTENT_ENGINE_URL"];
  return value && value.trim().startsWith("http") ? value.trim() : null;
}

export async function sendContentBrief(payload: Record<string, unknown>): Promise<{
  ok: boolean;
  configured: boolean;
  status?: number;
  detail?: string;
}> {
  const url = contentEngineEndpoint();
  if (!url) return { ok: false, configured: false, detail: "Content pipeline endpoint not configured" };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return { ok: true, configured: true, status: res.status };
    const text = await res.text().catch(() => "");
    return {
      ok: false,
      configured: true,
      status: res.status,
      detail: `Pipeline responded ${res.status} ${text.slice(0, 200)}`,
    };
  } catch (err) {
    return { ok: false, configured: true, detail: (err as Error).message };
  }
}

/** Append an automation timeline entry for a content item. */
export async function logContentEvent(
  contentId: string,
  stage: string,
  message: string,
  opts: { level?: "info" | "warn" | "error"; detail?: Record<string, unknown> } = {},
): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("content_events").insert({
      content_id: contentId,
      stage,
      level: opts.level ?? "info",
      message,
      detail: opts.detail ?? {},
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
  } catch {
    // Timeline logging must never break the pipeline call.
  }
}
