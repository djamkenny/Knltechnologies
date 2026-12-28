/**
 * Server-only helpers for the automation engine bridge.
 * Never imported directly by components.
 */

/**
 * Platform-level engine configuration lives on KnL Technology's own account —
 * it drives the public intake bridge, which has no signed-in caller.
 */
export const PLATFORM_SETTINGS_ID = "f6bbcbd3-640f-4a3e-bb8e-4a9574d22f50";

export interface EnginePayload {
  event?: string;
  [key: string]: unknown;
}

function endpoint(name: "ENGINE_PROVISION_URL" | "ENGINE_INTAKE_URL"): string | null {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : null;
}

/** Operator override for the engine intake endpoint, stored with the settings. */
export async function engineEndpointOverride(): Promise<string | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("engine_settings")
      .select("routing")
      .eq("id", PLATFORM_SETTINGS_ID)
      .maybeSingle();
    const routing = (data?.routing as Record<string, unknown> | null) ?? {};
    const url = routing["engine_intake_url"];
    return typeof url === "string" && url.trim().startsWith("http") ? url.trim() : null;
  } catch {
    return null;
  }
}

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

/** Push a payload to the automation engine. Returns a status the UI can show. */
export async function callEngine(
  target: "ENGINE_PROVISION_URL" | "ENGINE_INTAKE_URL",
  payload: EnginePayload,
): Promise<{ ok: boolean; configured: boolean; status?: number | undefined; url?: string | undefined; detail?: string | undefined }> {
  const url =
    (target === "ENGINE_INTAKE_URL" ? await engineEndpointOverride() : null) ?? endpoint(target);
  if (!url) return { ok: false, configured: false, detail: "Engine endpoint not configured" };

  const body = JSON.stringify(payload);
  let last = "";
  let lastStatus: number | undefined;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 400 * attempt));
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body,
        signal: AbortSignal.timeout(15_000),
      });
      lastStatus = res.status;
      if (res.ok) return { ok: true, configured: true, status: res.status, url };
      const text = await res.text().catch(() => "");
      last = `Engine responded ${res.status} ${text.slice(0, 300)}`;
      if (!RETRYABLE.has(res.status)) break;
    } catch (err) {
      last = (err as Error).message;
    }
  }

  return { ok: false, configured: true, status: lastStatus, url, detail: last };
}


/** Reject callers that do not present the project API key. */
export function authorizeEngineCall(request: Request): boolean {
  const provided =
    request.headers.get("apikey") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  const expected = process.env["SUPABASE_ANON_KEY"] ?? "";
  return expected.length > 0 && provided === expected;
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Authorize a server-to-server callback from the automation engine. Only the
 * private ENGINE_WEBHOOK_SECRET (or an optional PUBLIC_API_KEY override kept
 * server-side) is accepted — publishable/anon keys are public and never trusted.
 */
export function authorizePublicEngineCall(request: Request): boolean {
  const provided =
    request.headers.get("x-engine-secret") ??
    request.headers.get("x-api-key") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  if (!provided) return false;

  const publicKeys = new Set(
    [process.env["SUPABASE_PUBLISHABLE_KEY"], process.env["SUPABASE_ANON_KEY"]].filter(Boolean),
  );
  const accepted = [process.env["ENGINE_WEBHOOK_SECRET"], process.env["PUBLIC_API_KEY"]].filter(
    (value): value is string =>
      typeof value === "string" && value.length >= 16 && !publicKeys.has(value),
  );

  return accepted.some((expected) => safeEqual(provided, expected));
}

export function scoreToTier(score: number): 1 | 2 | 3 {
  if (score >= 75) return 1;
  if (score >= 45) return 2;
  return 3;
}

export interface EngineConfig {
  thresholds: Record<string, unknown>;
  routing: Record<string, unknown>;
  messaging: Record<string, unknown>;
  sources: Array<{
    provider: string;
    label: string;
    status: string;
    config: Record<string, unknown>;
    credentials: Record<string, unknown>;
  }>;
  destinations: Array<{
    provider: string;
    label: string;
    status: string;
    config: Record<string, unknown>;
    credentials: Record<string, unknown>;
  }>;
  messaging_channels: Array<{
    provider: string;
    label: string;
    status: string;
    config: Record<string, unknown>;
    credentials: Record<string, unknown>;
  }>;
}

/**
 * Assemble the customer configuration — connected sources, per-tier CRM
 * destinations with their credentials, thresholds and messaging rules — so the
 * automation engine can decide where each lead must be delivered.
 *
 * Scoped to one account: pass the partner id that owns the lead. Without one
 * the platform-level (KnL Technology) configuration is used, which is only
 * correct for leads that belong to KnL itself.
 */
export async function buildEngineConfig(partnerId?: string | null): Promise<EngineConfig> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const accountId = partnerId && partnerId.trim().length > 0 ? partnerId : PLATFORM_SETTINGS_ID;

  const [{ data: integrations }, { data: secrets }, { data: settings }] = await Promise.all([
    supabaseAdmin
      .from("integrations")
      .select("kind, provider, label, status, config")
      .eq("partner_id", accountId),
    supabaseAdmin
      .from("integration_credentials")
      .select("kind, provider, credentials")
      .eq("partner_id", accountId),
    supabaseAdmin.from("engine_settings").select("thresholds, routing, messaging").eq("id", accountId).maybeSingle(),
  ]);


  const secretFor = (kind: string, provider: string): Record<string, unknown> => {
    const hit = (secrets ?? []).find((s) => s.kind === kind && s.provider === provider);
    return (hit?.credentials as Record<string, unknown>) ?? {};
  };

  const pick = (kind: string) =>
    (integrations ?? [])
      .filter((i) => i.kind === kind)
      .map((i) => ({
        provider: i.provider,
        label: i.label,
        status: i.status,
        config: (i.config as Record<string, unknown>) ?? {},
        credentials: secretFor(i.kind, i.provider),
      }));

  return {
    thresholds: (settings?.thresholds as Record<string, unknown>) ?? {},
    routing: (settings?.routing as Record<string, unknown>) ?? {},
    messaging: (settings?.messaging as Record<string, unknown>) ?? {},
    sources: pick("source"),
    destinations: pick("destination"),
    messaging_channels: pick("messaging"),
  };
}

/** Account owner the engine should attribute this workspace's leads to. */
export function accountOwnerId(config: EngineConfig): string {
  const routing = config.routing as Record<string, unknown>;
  const fromSettings =
    typeof routing['account_id'] === "string" && routing['account_id'].trim().length > 0
      ? routing['account_id'].trim()
      : typeof routing['user_id'] === "string" && routing['user_id'].trim().length > 0
        ? (routing['user_id'] as string).trim()
        : null;
  return fromSettings ?? process.env["ACCOUNT_OWNER_ID"] ?? "default";
}

/** Stable identifier for the lead source (Meta Ads, landing page, webhook…). */
export function resolveSourceId(
  config: EngineConfig,
  input: { source?: string | null; channel?: string | null },
): string {
  const raw = (input.source ?? input.channel ?? "unknown").toString().trim();
  const slug = raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "unknown";
  const match = config.sources.find(
    (s) => s.provider.toLowerCase() === slug || s.label.toLowerCase().replace(/[^a-z0-9]+/g, "-") === slug,
  );
  return match?.provider ?? slug;
}

/**
 * Split an Airtable REST endpoint
 * (https://api.airtable.com/v0/{baseId}/{tableIdOrName}) into its parts so the
 * engine always receives base + table even when only the URL was configured.
 */
export function parseAirtableApiUrl(url: string | null): {
  baseId: string | null;
  tableName: string | null;
} {
  if (!url) return { baseId: null, tableName: null };
  const m = url.match(/airtable\.com\/v0\/(app[a-zA-Z0-9]+)\/([^/?#]+)/);
  if (!m) return { baseId: null, tableName: null };
  return { baseId: m[1] ?? null, tableName: decodeURIComponent(m[2] ?? "") || null };
}

function first(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return null;
}

/**
 * Resolve the CRM destination the engine must deliver this lead to, using the
 * per-tier routing rules the customer configured, plus its credentials.
 */
export function resolveDestinationConfig(
  config: EngineConfig,
  tier: 1 | 2 | 3,
): Record<string, unknown> {
  const routing = config.routing as Record<string, unknown>;
  // A tier rule can be a plain string ("Airtable") or an object
  // ({ provider, destination }) written by the destination console.
  const rule = routing[`tier${tier}`] ?? routing[`tier_${tier}`] ?? routing['default'];
  const desired =
    typeof rule === "string"
      ? rule
      : rule && typeof rule === "object" && !Array.isArray(rule)
        ? first(rule as Record<string, unknown>, ["provider", "destination", "label"])
        : null;
  const desiredSlug = desired?.toLowerCase().trim() ?? null;

  const active = config.destinations.filter((d) => d.status !== "disabled");

  const destination =
    (desiredSlug
      ? active.find(
          (d) =>
            d.provider.toLowerCase() === desiredSlug ||
            d.label.toLowerCase() === desiredSlug ||
            desiredSlug.includes(d.provider.toLowerCase()),
        )
      : undefined) ?? active[0];


  const alertChannel = config.messaging_channels[0];
  const alertUrl = alertChannel
    ? first({ ...alertChannel.config, ...alertChannel.credentials }, [
        "webhook_url",
        "url",
        "slack_webhook_url",
        "whatsapp_webhook_url",
      ])
    : null;

  if (!destination) {
    return {
      provider: null,
      tier,
      webhook_url: null,
      alert_channel: alertUrl,
      configured: false,
    };
  }

  const merged = { ...destination.config, ...destination.credentials } as Record<string, unknown>;
  const apiUrl = first(merged, ["api_url", "api_endpoint", "endpoint_url"]);
  const airtableParts = parseAirtableApiUrl(apiUrl);

  return {
    provider: destination.provider,
    label: destination.label,
    tier,
    configured: destination.status === "online",
    webhook_url: first(merged, [
      "webhook_url",
      "url",
      "script_url",
      "endpoint",
      "sheet_webhook_url",
      "apps_script_url",
    ]),
    api_token: first(merged, ["api_token", "access_token", "token", "api_key", "private_app_token"]),
    pipeline_id: first(merged, ["pipeline_id", "pipeline"]),
    deal_stage: first(merged, ["deal_stage", "stage", "dealstage"]),
    owner_id: first(merged, ["owner_id", "owner"]),
    alert_channel: first(merged, ["alert_channel", "slack_webhook_url"]) ?? alertUrl,
    airtable_base_id: first(merged, ["airtable_base_id", "base_id"]) ?? airtableParts.baseId,
    airtable_table_name:
      first(merged, ["airtable_table_name", "table_name", "table"]) ?? airtableParts.tableName,
    api_url: apiUrl,
    extra: merged,
  };
}

/**
 * Canonical wire format handed to the automation engine. Every inbound source
 * (landing page, public intake API, simulator) submits this exact shape:
 * the required contract keys first, then the full configuration context the
 * engine needs to score, route and deliver the lead.
 */
export function toEnginePayload(body: Record<string, unknown>) {
  const lead = (body['lead_data'] ?? {}) as Record<string, unknown>;
  const dest = (body['destination_config'] ?? {}) as Record<string, unknown>;
  const config = (body['config'] ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
  const opt = (v: unknown) => (v === undefined ? null : v);

  const thresholds = (config['thresholds'] ?? {}) as Record<string, unknown>;
  const routing = (config['routing'] ?? {}) as Record<string, unknown>;
  const messaging = (config['messaging'] ?? {}) as Record<string, unknown>;

  return {
    // --- required contract ---
    lead_id: str(body['lead_id']),
    user_id: str(body['user_id']),
    source_id: str(body['source_id']),
    lead_data: {
      name: str(lead['name']),
      company: str(lead['company']),
      email: str(lead['email']),
      phone: str(lead['phone']),
      team_size: str(lead['team_size']),
      message: str(lead['message']),
      // extra normalized lead context
      budget: opt(lead['budget']),
      channel: str(lead['channel']),
      source: str(body['source_id']),
    },
    destination_config: {
      provider: str(dest['provider']),
      webhook_url: str(dest['webhook_url']),
      alert_channel: str(dest['alert_channel']),
      // full destination detail so the engine can write to the target system
      label: str(dest['label']),
      tier: opt(dest['tier']),
      configured: dest['configured'] === true,
      api_token: opt(dest['api_token']),
      pipeline_id: opt(dest['pipeline_id']),
      deal_stage: opt(dest['deal_stage']),
      owner_id: opt(dest['owner_id']),
      airtable_base_id: opt(dest['airtable_base_id']),
      airtable_table_name: opt(dest['airtable_table_name']),
      api_url: opt(dest['api_url']),
      settings: (dest['extra'] ?? {}) as Record<string, unknown>,
    },

    // --- configuration context ---
    destination_config_by_tier: (body['destination_config_by_tier'] ?? {}) as Record<string, unknown>,
    scoring: {
      thresholds,
      tier: opt(body['tier']),
      score: opt(body['score']),
    },
    routing_rules: routing,
    messaging_rules: messaging,
    account: {
      user_id: str(body['user_id']),
      source_id: str(body['source_id']),
    },

    // --- commerce context (present for product/service purchase requests) ---
    request_type: str(body['request_type'] ?? "lead"),
    order: (body['order'] ?? null) as Record<string, unknown> | null,

    meta: {
      submitted_at: new Date().toISOString(),
      origin: str(body['origin'] ?? "oasis"),
      schema_version: "1.2",
    },
  };
}



export interface LeadDispatchInput {
  lead_id: string;
  score?: number | null;
  tier?: number | null;
  company?: string | null;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  channel?: string | null;
  source?: string | null;
  payload?: Record<string, unknown> | null;
  /**
   * Tenant-owned delivery target (e.g. a storefront's own Google Sheet web app
   * URL). When provided, the platform-level destinations are NOT used at all —
   * the lead belongs to that seller and must never be written into another
   * customer's destination.
   */
  destinationOverride?: {
    provider?: string;
    label?: string;
    webhook_url: string | null;
    owner_user_id?: string | null;
  } | null;
  /** Account id the engine should attribute the lead to (store owner, etc.). */
  ownerUserId?: string | null;
  /** Partner account that owns this lead — selects whose Setup config is used. */
  partnerId?: string | null;
}


/** Build a destination block from a tenant-owned webhook/sheet URL. */
function scopedDestination(
  override: NonNullable<LeadDispatchInput["destinationOverride"]>,
  tier: 1 | 2 | 3,
): Record<string, unknown> {
  const url = override.webhook_url && override.webhook_url.trim().length > 0
    ? override.webhook_url.trim()
    : null;
  return {
    provider: url ? (override.provider ?? "google_sheets") : null,
    label: override.label ?? "Store owner destination",
    tier,
    configured: Boolean(url),
    webhook_url: url,
    script_url: url,
    api_url: url,
    alert_channel: null,
    api_token: null,
    pipeline_id: null,
    deal_stage: null,
    owner_id: override.owner_user_id ?? null,
    airtable_base_id: null,
    airtable_table_name: null,
    scope: "store",
    extra: {},
  };
}

/**
 * Build the multi-tenant payload handed to the automation engine: account and
 * source identifiers, normalized lead data, and the resolved destination
 * credentials for the lead's tier.
 */
export async function buildLeadDispatchPayload(lead: LeadDispatchInput) {
  const config = await buildEngineConfig(lead.partnerId ?? null);
  const payload = lead.payload ?? {};
  const tier = (lead.tier === 1 || lead.tier === 2 || lead.tier === 3
    ? lead.tier
    : scoreToTier(lead.score ?? 0)) as 1 | 2 | 3;

  const budgetRaw = first(payload, ["budget", "deal_size", "value"]);
  const budget = budgetRaw ? Number(String(budgetRaw).replace(/[^0-9.]/g, "")) : null;

  const override = lead.destinationOverride ?? null;
  const destinationFor = (t: 1 | 2 | 3) =>
    override ? scopedDestination(override, t) : resolveDestinationConfig(config, t);

  // A tenant-scoped lead must not carry the platform's own destinations or
  // credentials — strip them so nothing can be delivered to another account.
  const outboundConfig = override
    ? { ...config, destinations: [], messaging_channels: [], routing: {} }
    : config;

  return {
    body: {
      lead_id: lead.lead_id,
      user_id:
        lead.ownerUserId && lead.ownerUserId.length > 0
          ? lead.ownerUserId
          : accountOwnerId(config),
      source_id: resolveSourceId(config, lead),
      lead_data: {
        name: lead.contact_name ?? null,
        email: lead.email ?? null,
        phone: lead.phone ?? null,
        company: lead.company ?? null,
        budget: budget !== null && Number.isFinite(budget) ? budget : null,
        channel: lead.channel ?? null,
        message: typeof payload['message'] === "string" ? payload['message'] : "",
        team_size: typeof payload['team_size'] === "string" ? payload['team_size'] : "",
      },
      destination_config: destinationFor(tier),
      // The engine scores the lead itself, so ship every tier's destination and
      // let it pick once the final tier is known.
      destination_config_by_tier: {
        "1": destinationFor(1),
        "2": destinationFor(2),
        "3": destinationFor(3),
      },
      tier,
      score: lead.score ?? null,
      config: outboundConfig,
    },
    config,
  };
}



const SECRET_HINT = /(token|secret|key|password|credential|apikey|json|private)/i;

/** Deep-copy a payload with any credential-looking values masked. */
export function maskSensitive(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(maskSensitive);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === "string" && v.length > 0 && SECRET_HINT.test(k)) {
        out[k] = `${v.slice(0, 3)}••••${v.slice(-2)}`;
      } else {
        out[k] = maskSensitive(v);
      }
    }
    return out;
  }
  return value;
}
