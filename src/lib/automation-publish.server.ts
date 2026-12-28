/**
 * Server-only bridge to the external automation workflow that performs the
 * actual platform API calls. Each request carries the publishing user's own
 * account id and access token, so one workflow serves every account.
 */

export interface AutomationPublishPayload {
  caption: string;
  mediaUrl: string | null;
  /** "image" | "video" | "text" — what mediaUrl holds. */
  mediaType?: "image" | "video" | "text";
  targetPlatform: string;
  targetAccountId: string;
  userAccessToken: string;
  /** Extra context the workflow can log or branch on. */
  postId?: string | undefined;
  userId?: string | undefined;

  partnerId?: string;
  scheduledFor?: string | null;
  link?: string | null;
}

/** Operator override stored with the platform engine settings. */
export async function automationPublishOverride(): Promise<string | null> {
  try {
    const { PLATFORM_SETTINGS_ID } = await import("./engine.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("engine_settings")
      .select("routing")
      .eq("id", PLATFORM_SETTINGS_ID)
      .maybeSingle();
    const routing = (data?.routing as Record<string, unknown> | null) ?? {};
    const url = routing["publish_webhook_url"];
    return typeof url === "string" && url.trim().startsWith("http") ? url.trim() : null;
  } catch {
    return null;
  }
}

/** Endpoint configured through environment variables only. */
export function automationPublishEnvEndpoint(): string | null {
  const value =
    process.env["N8N_PUBLISH_URL"] ??
    process.env["AUTOMATION_PUBLISH_URL"] ??
    process.env["SOCIAL_PUBLISH_WEBHOOK_URL"];
  const url = value?.trim() ?? "";
  return url.startsWith("http") ? url : null;
}

/** Where approved posts are dispatched: operator override first, then env. */
export async function automationPublishEndpoint(): Promise<string | null> {
  return (await automationPublishOverride()) ?? automationPublishEnvEndpoint();
}

export async function publishViaAutomation(
  payload: AutomationPublishPayload,
): Promise<{ ok: boolean; detail: string; url: string | null }> {
  const endpoint = await automationPublishEndpoint();
  if (!endpoint) {
    return { ok: false, detail: "The automation publishing endpoint is not configured.", url: null };
  }
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    });
    const text = await res.text().catch(() => "");
    if (!res.ok) {
      return {
        ok: false,
        detail: `Automation responded ${res.status} ${text.slice(0, 200)}`,
        url: null,
      };
    }
    let external: string | null = null;
    try {
      const json = JSON.parse(text) as { url?: string; permalink?: string };
      external = json.url ?? json.permalink ?? null;
    } catch {
      external = null;
    }
    return { ok: true, detail: "Sent to the automation workflow", url: external };
  } catch (err) {
    return { ok: false, detail: (err as Error).message, url: null };
  }
}
