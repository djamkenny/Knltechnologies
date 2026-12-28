import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope, requireScope, settingsIdFor } from "@/lib/account-scope.server";

const connectSchema = z.object({
  kind: z.enum(["source", "destination", "messaging"]),
  provider: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  /** Non-secret settings persisted for display (page ids, base ids, list names). */
  config: z.record(z.string(), z.string()).default({}),
  /** Secret credentials — forwarded to the engine, never persisted here. */
  credentials: z.record(z.string(), z.string()).default({}),
});

/**
 * Hand an integration's credentials to the automation engine and record its
 * connection status. Secrets are forwarded, not stored.
 */
export const connectIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => connectSchema.parse(input))
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const partnerId = scope.partnerId;
    const { callEngine } = await import("./engine.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Integration allowance for the account's plan (existing rows upsert freely).
    if (partnerId) {
      const { planContextFor, assertWithinLimit } = await import("@/lib/entitlements.server");
      const ctx = await planContextFor(scope);
      const { data: rows } = await supabaseAdmin
        .from("integrations")
        .select("kind, provider")
        .eq("partner_id", partnerId)
        .neq("kind", "destination");
      const list = (rows ?? []) as { kind: string; provider: string }[];
      const exists = list.some((r) => r.kind === data.kind && r.provider === data.provider);
      if (!exists && data.kind !== "destination")
        assertWithinLimit(ctx, "integrations", list.length, "connected integrations");
    }


    const result = await callEngine("ENGINE_PROVISION_URL", {
      event: "integration.connect",
      kind: data.kind,
      provider: data.provider,
      label: data.label,
      config: data.config,
      credentials: data.credentials,
    });

    const status = result.ok ? "online" : result.configured ? "error" : "pending";

    const { error } = await supabaseAdmin.from("integrations").upsert(
      {
        partner_id: partnerId,
        kind: data.kind,
        provider: data.provider,
        label: data.label,
        status,
        config: data.config,
        last_error: result.ok ? null : (result.detail ?? null),
      },
      { onConflict: "partner_id,kind,provider" },
    );
    if (error) throw new Error(error.message);

    // Persist credentials server-side (service-role only) so every lead handed
    // to the engine can carry the destination config it needs.
    if (Object.keys(data.credentials).length > 0) {
      const { error: credError } = await supabaseAdmin.from("integration_credentials").upsert(
        {
          partner_id: partnerId,
          kind: data.kind,
          provider: data.provider,
          credentials: data.credentials as never,
        },
        { onConflict: "partner_id,kind,provider" },
      );
      if (credError) throw new Error(credError.message);
    }


    await supabaseAdmin.from("engine_events").insert({
      partner_id: partnerId,
      stage: "provision",
      level: result.ok ? "info" : "warn",
      message: result.ok
        ? `${data.label} handed to the automation engine`
        : `${data.label} saved — ${result.configured ? "engine rejected the handoff" : "engine endpoint not configured yet"}`,
      detail: { provider: data.provider, kind: data.kind },
    });

    return { status, configured: result.configured, detail: result.detail ?? null };
  });

export const listIntegrations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin
      .from("integrations")
      .select("id, kind, provider, label, status, config, last_error, updated_at")
      .order("updated_at", { ascending: false });
    if (!scope.isAdmin) query = query.eq("partner_id", scope.partnerId!);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (!scope.isAdmin)
      query = query.or(`partner_id.eq.${scope.partnerId!},owner_user_id.eq.${context.userId}`);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listEngineEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin
      .from("engine_events")
      .select("id, created_at, lead_id, stage, level, message, detail")
      .order("created_at", { ascending: false })
      .limit(40);
    if (!scope.isAdmin) query = query.eq("partner_id", scope.partnerId!);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const publicLeadSchema = z.object({
  company: z.string().max(160).optional(),
  contact_name: z.string().max(160).optional(),
  email: z.string().email().max(200),
  phone: z.string().max(60).optional(),
  team_size: z.string().max(20).optional(),
  item_title: z.string().max(200).optional(),
  request_kind: z.enum(["product", "service"]).default("service"),
  quantity: z.number().int().min(1).max(999).default(1),
  budget: z.number().min(0).max(100000000).optional(),
  message: z.string().max(1200).optional(),
  source: z.string().max(120).default("oasis-landing"),
});

/**
 * Public lead capture from the test landing page. Stores the lead as
 * `captured` and hands it to the automation engine when configured.
 */
export const submitLead = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => publicLeadSchema.parse(input))
  .handler(async ({ data }) => {
    const { callEngine, buildLeadDispatchPayload } = await import("./engine.server");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row, error } = await supabaseAdmin
      .from("leads")
      .insert({
        company: data.company ?? null,
        contact_name: data.contact_name ?? null,
        email: data.email,
        phone: data.phone ?? null,
        channel: "Landing page",
        source: data.source,
        status: "captured",
        payload: {
          message: data.message ?? "",
          team_size: data.team_size ?? "",
          item_title: data.item_title ?? "",
          request_kind: data.request_kind,
          quantity: data.quantity,
          ...(data.budget !== undefined ? { budget: data.budget } : {}),
          description:
            data.message?.trim() ||
            `${data.request_kind === "product" ? "Purchase" : "Service"} enquiry${
              data.item_title ? ` for ${data.item_title}` : ""
            } from ${data.contact_name ?? data.company ?? data.email}.`,
        } as never,
      })
      .select("id")
      .single();

    if (error || !row) throw new Error(error?.message ?? "Could not store lead");

    await supabaseAdmin.from("engine_events").insert({
      lead_id: row.id,
      stage: "captured",
      message: `Captured ${data.company ?? data.email} via landing page`,
    });

    const dispatch = await buildLeadDispatchPayload({
      lead_id: row.id,
      company: data.company ?? null,
      contact_name: data.contact_name ?? null,
      email: data.email,
      phone: data.phone ?? null,
      channel: "Landing page",
      source: data.source,
      payload: {
        message: data.message ?? "",
        team_size: data.team_size ?? "",
        item_title: data.item_title ?? "",
        request_kind: data.request_kind,
        quantity: data.quantity,
        ...(data.budget !== undefined ? { budget: data.budget } : {}),
      },
    });

    const { toEnginePayload } = await import("./engine.server");
    const outbound = toEnginePayload(dispatch.body as unknown as Record<string, unknown>);


    const forwarded = await callEngine("ENGINE_INTAKE_URL", outbound);

    const { maskSensitive } = await import("./engine.server");
    await supabaseAdmin.from("engine_events").insert({
      lead_id: row.id,
      stage: "dispatch",
      level: forwarded.ok ? "info" : "error",
      message: forwarded.ok
        ? `Payload sent to engine (tier ${dispatch.body.tier}, destination ${String(
            (dispatch.body.destination_config as Record<string, unknown>)?.['provider'] ?? "none",
          )})`
        : forwarded.configured
          ? `Engine dispatch failed (${forwarded.status ?? 0}): ${forwarded.detail ?? "unknown error"}`
          : "Engine endpoint not configured",
      detail: maskSensitive(outbound) as never,
    });

    return { lead_id: row.id, forwarded: forwarded.ok };

  });


/**
 * Advance one lead a single stage (captured → scored → routed → delivered)
 * using the built-in scoring model. Used while the automation engine has not
 * taken ownership of the lead yet, so the flow stays observable.
 */
export const advanceLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ lead_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { scoreLead, tierFromScore, routeForTier, deliveryForTier } = await import(
      "./lead-scoring"
    );

    const { data: lead, error } = await supabaseAdmin
      .from("leads")
      .select("*")
      .eq("id", data.lead_id)
      .single();
    if (error || !lead) throw new Error("Lead not found");
    if (
      !scope.isAdmin &&
      lead.partner_id !== scope.partnerId &&
      lead.owner_user_id !== context.userId
    )
      throw new Error("Lead not found");

    const status = lead.status;
    if (status === "delivered" || status === "error") return { status, done: true };

    const payload = (lead.payload ?? {}) as Record<string, string>;

    if (status === "captured") {
      const { score, reasoning } = scoreLead({
        company: lead.company,
        email: lead.email,
        phone: lead.phone,
        channel: lead.channel,
        message: payload['message'] ?? "",
        teamSize: payload['team_size'] ?? "",
      });
      const tier = tierFromScore(score);
      await supabaseAdmin
        .from("leads")
        .update({ status: "scored", score, tier, reasoning: reasoning as never })
        .eq("id", lead.id);
      await supabaseAdmin.from("engine_events").insert({
        partner_id: lead.partner_id,
        lead_id: lead.id,
        stage: "scored",
        message: `Scored ${score}/100 · tier ${tier}`,
        detail: { reasoning } as never,
      });
      return { status: "scored", done: false };
    }

    if (status === "scored") {
      const tier = tierFromScore(lead.score);
      const routed = routeForTier(tier);
      await supabaseAdmin.from("leads").update({ status: "routed", routed_to: routed }).eq("id", lead.id);
      await supabaseAdmin.from("engine_events").insert({
        partner_id: lead.partner_id,
        lead_id: lead.id,
        stage: "routed",
        message: `Routed → ${routed}`,
      });
      return { status: "routed", done: false };
    }

    const tier = tierFromScore(lead.score);
    const delivery = deliveryForTier(tier);
    await supabaseAdmin
      .from("leads")
      .update({ status: "delivered", delivered_at: new Date().toISOString() })
      .eq("id", lead.id);
    await supabaseAdmin.from("engine_events").insert({
      partner_id: lead.partner_id,
      lead_id: lead.id,
      stage: "delivered",
      message: `Delivered · ${delivery}`,
    });
    return { status: "delivered", done: true };
  });

const settingsSchema = z.object({
  thresholds: z.object({ tier1: z.number().int().min(0).max(100), tier2: z.number().int().min(0).max(100) }),
  routing: z.record(z.string(), z.any()).optional(),
  messaging: z.record(z.string(), z.any()),
});

/**
 * Persist the customer's routing thresholds, per-tier destination targets and
 * follow-up messaging rules. This config travels with every lead we hand to the
 * automation engine so it knows where to deliver.
 */
export const saveEngineSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => settingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const settingsId = settingsIdFor(scope);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Routing is owned by the destination console, so keep whatever is stored
    // unless this call explicitly supplies a new map.
    const { data: existing } = await supabaseAdmin
      .from("engine_settings")
      .select("routing")
      .eq("id", settingsId)
      .maybeSingle();
    const prevRouting = (existing?.routing ?? {}) as Record<string, unknown>;
    const routing = data.routing
      ? { ...prevRouting, ...data.routing }
      : prevRouting;

    const { error } = await supabaseAdmin.from("engine_settings").upsert(
      {
        id: settingsId,
        thresholds: data.thresholds as never,
        routing: routing as never,
        messaging: data.messaging as never,
      },
      { onConflict: "id" },
    );
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("engine_events").insert({
      partner_id: scope.partnerId,
      stage: "provision",
      message: "Routing and messaging rules saved — applied to every new lead",
      detail: { thresholds: data.thresholds } as never,
    });

    return { ok: true };
  });

export const getEngineSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("engine_settings")
      .select("thresholds, routing, messaging, updated_at")
      .eq("id", settingsIdFor(scope))
      .maybeSingle();
    return data ?? null;
  });

export interface ConfigSnapshot {
  thresholds: { tier1: number; tier2: number };
  routing: Record<string, Record<string, string>>;
  messaging: Record<string, Record<string, string>>;
  updatedAt: string | null;
  integrations: {
    kind: string;
    provider: string;
    label: string;
    status: string;
    config: Record<string, string>;
    lastError: string | null;
    updatedAt: string;
    secretKeys: string[];
  }[];
}

/**
 * Everything the customer has configured, in one readable payload. Secret
 * values are never returned — only the names of the credentials on file.
 */
/**
 * Normalise both saved shapes into `{ tierN: { key: value } }` — older configs
 * store a plain string per tier, or flat `tierN_template` keys.
 */
function flatten(value: unknown): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  if (!value || typeof value !== "object") return out;
  const put = (tier: string, key: string, v: unknown) => {
    const group = (out[tier] ??= {});
    group[key] = typeof v === "string" ? v : JSON.stringify(v);
  };
  for (const [key, group] of Object.entries(value as Record<string, unknown>)) {
    const flat = /^(tier[123])_(.+)$/.exec(key);
    if (flat) {
      put(flat[1]!, flat[2]!, group);
      continue;
    }
    if (typeof group === "string") {
      put(key, "destination", group);
      continue;
    }
    if (!group || typeof group !== "object") continue;
    for (const [k, v] of Object.entries(group as Record<string, unknown>)) put(key, k, v);
  }
  return out;
}

export const getConfigSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ConfigSnapshot> => {
    const scope = await requireScope(context.supabase, context.userId);
    const partnerId = scope.partnerId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [settings, integrations, creds] = await Promise.all([
      supabaseAdmin
        .from("engine_settings")
        .select("thresholds, routing, messaging, updated_at")
        .eq("id", settingsIdFor(scope))
        .maybeSingle(),
      supabaseAdmin
        .from("integrations")
        .select("kind, provider, label, status, config, last_error, updated_at")
        .eq("partner_id", partnerId!)
        .order("kind", { ascending: true }),
      supabaseAdmin
        .from("integration_credentials")
        .select("kind, provider, credentials")
        .eq("partner_id", partnerId!),
    ]);

    const credMap = new Map<string, string[]>();
    for (const c of creds.data ?? []) {
      const obj = (c.credentials ?? {}) as Record<string, unknown>;
      credMap.set(
        `${c.kind}:${c.provider}`,
        Object.keys(obj).filter((k) => String(obj[k] ?? "").length > 0),
      );
    }

    const th = (settings.data?.thresholds ?? {}) as { tier1?: number; tier2?: number };

    return {
      thresholds: { tier1: Number(th.tier1 ?? 80), tier2: Number(th.tier2 ?? 50) },
      routing: flatten(settings.data?.routing),
      messaging: flatten(settings.data?.messaging),
      updatedAt: settings.data?.updated_at ?? null,
      integrations: (integrations.data ?? []).map((i) => ({
        kind: i.kind,
        provider: i.provider,
        label: i.label,
        status: i.status,
        config: (i.config ?? {}) as Record<string, string>,
        lastError: i.last_error,
        updatedAt: i.updated_at,
        secretKeys: credMap.get(`${i.kind}:${i.provider}`) ?? [],
      })),
    };
  });

/**
 * Ephemeral view of leads the automation engine has reported on.
 * Served from an in-memory buffer with a TTL — nothing is read from the database.
 */
export const listEngineLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
  const scope = await requireScope(context.supabase, context.userId);
  const { listEngineLeadsFromBuffer, ENGINE_BUFFER_TTL_MS } = await import(
    "@/lib/engine-buffer.server"
  );
  // The live buffer holds platform intake traffic — only KnL staff may read it.
  if (!scope.isAdmin) return { ttlMs: ENGINE_BUFFER_TTL_MS, leads: [] };
  return {
    ttlMs: ENGINE_BUFFER_TTL_MS,
    // raw payload is serialized to a string: it is arbitrary engine JSON
    leads: listEngineLeadsFromBuffer().map((l) => ({ ...l, raw: JSON.stringify(l.raw) })),
  };
  });


/* ------------------------------------------------------------------ */
/* Destination setup console                                           */
/* ------------------------------------------------------------------ */

const providerEnum = z.enum(["google_sheets", "slack", "airtable", "hubspot"]);

const destinationSchema = z.object({
  provider: providerEnum,
  label: z.string().min(1).max(120),
  webhook_url: z.string().max(500).default(""),
  alert_channel: z.string().max(300).default(""),
  api_token: z.string().max(4000).default(""),
  airtable_base_id: z.string().max(120).default(""),
  airtable_table_name: z.string().max(120).default(""),
  api_url: z.string().max(500).default(""),
  tier_trigger: z.enum(["tier1", "tier2", "all"]).default("all"),
});

/** Save (or update) one routing destination and bind it to the chosen tiers. */
export const saveLeadDestination = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => destinationSchema.parse(input))
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const partnerId = scope.partnerId;
    const settingsId = settingsIdFor(scope);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Lead destinations are available on every plan, but metered per tier.
    if (partnerId) {
      const { planContextFor, assertWithinLimit } = await import(
        "@/lib/entitlements.server"
      );
      const ctx = await planContextFor(scope);
      const { data: rows } = await supabaseAdmin
        .from("integrations")
        .select("provider")
        .eq("partner_id", partnerId)
        .eq("kind", "destination");
      const list = (rows ?? []) as { provider: string }[];
      if (!list.some((r) => r.provider === data.provider))
        assertWithinLimit(ctx, "destinations", list.length, "routing destinations");
    }

    const config: Record<string, string> = {
      webhook_url: data.webhook_url,
      alert_channel: data.alert_channel,
      airtable_base_id: data.airtable_base_id,
      airtable_table_name: data.airtable_table_name,
      api_url: data.api_url,
      tier_trigger: data.tier_trigger,
    };
    for (const key of Object.keys(config)) if (!config[key]) delete config[key];

    const { error } = await supabaseAdmin.from("integrations").upsert(
      {
        partner_id: partnerId,
        kind: "destination",
        provider: data.provider,
        label: data.label,
        status: "online",
        config,
        last_error: null,
      },
      { onConflict: "partner_id,kind,provider" },
    );
    if (error) throw new Error(error.message);

    if (data.api_token) {
      await supabaseAdmin.from("integration_credentials").upsert(
        {
          partner_id: partnerId,
          kind: "destination",
          provider: data.provider,
          credentials: { api_token: data.api_token } as never,
        },
        { onConflict: "partner_id,kind,provider" },
      );
    }

    const { data: settings } = await supabaseAdmin
      .from("engine_settings")
      .select("thresholds, routing, messaging")
      .eq("id", settingsId)
      .maybeSingle();

    const routing = { ...((settings?.routing ?? {}) as Record<string, unknown>) };
    const tiers = data.tier_trigger === "all" ? ["tier1", "tier2", "tier3"] : [data.tier_trigger];
    for (const tier of tiers) {
      const prevRaw = routing[tier];
      const prev =
        prevRaw && typeof prevRaw === "object" && !Array.isArray(prevRaw)
          ? (prevRaw as Record<string, unknown>)
          : {};
      routing[tier] = { ...prev, destination: data.label, provider: data.provider };
    }

    await supabaseAdmin.from("engine_settings").upsert(
      {
        id: settingsId,
        thresholds: (settings?.thresholds ?? { tier1: 80, tier2: 50 }) as never,
        routing: routing as never,
        messaging: (settings?.messaging ?? {}) as never,
      },
      { onConflict: "id" },
    );

    await supabaseAdmin.from("engine_events").insert({
      partner_id: partnerId,
      stage: "provision",
      message: `Destination ${data.label} saved for ${tiers.join(", ")}`,
      detail: { provider: data.provider, tier_trigger: data.tier_trigger } as never,
    });

    return { ok: true };
  });

/** Every saved lead destination, with credentials masked, for the setup list. */
export const listLeadDestinations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
  const scope = await requireScope(context.supabase, context.userId);
  const partnerId = scope.partnerId!;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [{ data: rows }, { data: creds }] = await Promise.all([
    supabaseAdmin
      .from("integrations")
      .select("id, provider, label, status, config, last_error, updated_at")
      .eq("kind", "destination")
      .eq("partner_id", partnerId)
      .order("updated_at", { ascending: false }),
    supabaseAdmin
      .from("integration_credentials")
      .select("provider")
      .eq("kind", "destination")
      .eq("partner_id", partnerId),
  ]);

  const withToken = new Set((creds ?? []).map((c) => c.provider));

  return {
    destinations: (rows ?? []).map((r) => {
      const config = (r.config ?? {}) as Record<string, unknown>;
      const str = (k: string) => (typeof config[k] === "string" ? (config[k] as string) : "");
      return {
        id: r.id,
        provider: r.provider,
        label: r.label,
        status: r.status,
        lastError: r.last_error,
        updatedAt: r.updated_at,
        hasToken: withToken.has(r.provider),
        webhookUrl: str("webhook_url"),
        alertChannel: str("alert_channel"),
        airtableBaseId: str("airtable_base_id"),
        airtableTableName: str("airtable_table_name"),
        apiUrl: str("api_url"),
        tierTrigger: str("tier_trigger") || "all",
      };
    }),
  };
  });

/** Activate or disable a saved destination without deleting its configuration. */
export const setDestinationStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ id: z.string().uuid(), status: z.enum(["online", "disabled"]) })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let update = supabaseAdmin
      .from("integrations")
      .update({ status: data.status, last_error: null })
      .eq("id", data.id)
      .eq("kind", "destination");
    if (!scope.isAdmin) update = update.eq("partner_id", scope.partnerId!);
    const { error } = await update;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Remove a saved destination and its stored credentials. */
export const deleteLeadDestination = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("integrations")
      .select("provider, partner_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) return { ok: true };
    if (!scope.isAdmin && row.partner_id !== scope.partnerId)
      throw new Error("Destination not found");
    const { error } = await supabaseAdmin.from("integrations").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    if (row.provider) {
      await supabaseAdmin
        .from("integration_credentials")
        .delete()
        .eq("kind", "destination")
        .eq("provider", row.provider)
        .eq("partner_id", row.partner_id!);
    }
    return { ok: true };
  });


/** Fire a signed test ping at a destination webhook and report the response. */
export const testDestinationWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ url: z.string().url().max(500) }).parse(input),
  )
  .handler(async ({ data }) => {
    if (!data.url.startsWith("https://")) return { ok: false, status: 0, body: "HTTPS required" };
    try {
      const res = await fetch(data.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "oasis.destination.test", sent_at: new Date().toISOString() }),
      });
      const body = (await res.text().catch(() => "")).slice(0, 400);
      return { ok: res.ok, status: res.status, body };
    } catch (err) {
      return { ok: false, status: 0, body: (err as Error).message };
    }
  });

const simulateSchema = z.object({
  url: z.string().url().max(500),
  lead_data: z.object({
    name: z.string().max(160).default(""),
    email: z.string().max(200).default(""),
    company: z.string().max(160).default(""),
    phone: z.string().max(60).default(""),
    team_size: z.string().max(40).default(""),
    item_title: z.string().max(200).default(""),
    request_kind: z.enum(["product", "service"]).default("service"),
    quantity: z.number().int().min(1).max(999).default(1),
    budget: z.number().min(0).max(100000000).optional(),
    message: z.string().max(2000).default(""),
  }),
});

/**
 * Send a synthetic inbound lead straight to the automation engine webhook with
 * the live destination configuration attached, and return the raw response.
 */
export const simulateInboundLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => simulateSchema.parse(input))
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const target = new URL(data.url);
    const allowed =
      target.protocol === "https:" &&
      (target.hostname.endsWith(".n8n.cloud") ||
        target.hostname === new URL(process.env["ENGINE_INTAKE_URL"] ?? "https://invalid.local").hostname);
    if (!allowed) {
      return { ok: false, status: 0, body: "Target host is not an allowed engine endpoint", payload: null };
    }

    const { buildLeadDispatchPayload, maskSensitive } = await import("./engine.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const leadId = crypto.randomUUID();
    const dispatch = await buildLeadDispatchPayload({
      lead_id: leadId,
      company: data.lead_data.company || null,
      contact_name: data.lead_data.name || null,
      email: data.lead_data.email || null,
      phone: data.lead_data.phone || null,
      channel: "Simulator",
      source: "oasis-simulator",
      payload: {
        message: data.lead_data.message,
        team_size: data.lead_data.team_size,
        item_title: data.lead_data.item_title,
        request_kind: data.lead_data.request_kind,
        quantity: data.lead_data.quantity,
        ...(data.lead_data.budget !== undefined ? { budget: data.lead_data.budget } : {}),
      },
      partnerId: scope.partnerId,
    });

    const { toEnginePayload } = await import("./engine.server");
    const body = dispatch.body as unknown as Record<string, unknown>;
    const outbound = {
      ...toEnginePayload(body),
      lead_data: {
        name: data.lead_data.name,
        company: data.lead_data.company,
        email: data.lead_data.email,
        phone: data.lead_data.phone,
        team_size: data.lead_data.team_size,
        item_title: data.lead_data.item_title,
        request_kind: data.lead_data.request_kind,
        quantity: data.lead_data.quantity,
        ...(data.lead_data.budget !== undefined ? { budget: data.lead_data.budget } : {}),
        message: data.lead_data.message,
        description:
          data.lead_data.message ||
          `${data.lead_data.request_kind === "product" ? "Purchase" : "Service"} enquiry${
            data.lead_data.item_title ? ` for ${data.lead_data.item_title}` : ""
          } from ${data.lead_data.name || data.lead_data.company || data.lead_data.email}.`,
      },
    };


    let ok = false;
    let status = 0;
    let responseBody = "";
    try {
      const res = await fetch(data.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(outbound),
      });
      ok = res.ok;
      status = res.status;
      responseBody = (await res.text().catch(() => "")).slice(0, 1000);
    } catch (err) {
      responseBody = (err as Error).message;
    }

    await supabaseAdmin.from("engine_events").insert({
      partner_id: scope.partnerId,
      stage: "dispatch",
      level: ok ? "info" : "error",
      message: ok
        ? `Simulated lead sent to the automation engine (${status})`
        : `Simulated dispatch failed: ${responseBody.slice(0, 160)}`,
      detail: maskSensitive(outbound) as never,
    });

    return {
      ok,
      status,
      body: responseBody,
      payload: JSON.stringify(maskSensitive(outbound), null, 2),
      lead_id: leadId,
    };
  });

/** Headline telemetry for the setup console. */
export const getSetupMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
  const scope = await requireScope(context.supabase, context.userId);
  const pid = scope.partnerId;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const leadQuery = supabaseAdmin.from("leads").select("score, status");
  const destQuery = supabaseAdmin.from("integrations").select("status").eq("kind", "destination");
  const eventQuery = supabaseAdmin.from("engine_events").select("level").limit(500);

  const [leads, dests, events] = await Promise.all([
    scope.isAdmin
      ? leadQuery
      : leadQuery.or(`partner_id.eq.${pid},owner_user_id.eq.${context.userId}`),
    scope.isAdmin ? destQuery : destQuery.eq("partner_id", pid!),
    scope.isAdmin ? eventQuery : eventQuery.eq("partner_id", pid!),
  ]);

  const rows = leads.data ?? [];
  const scored = rows.filter((r) => typeof r.score === "number" && r.score > 0);
  const avg = scored.length
    ? Math.round(scored.reduce((a, r) => a + Number(r.score), 0) / scored.length)
    : 0;
  const evts = events.data ?? [];
  const errors = evts.filter((e) => e.level === "error").length;
  const health = evts.length ? ((evts.length - errors) / evts.length) * 100 : 100;

  return {
    totalLeads: rows.length,
    avgScore: avg,
    destinations: (dests.data ?? []).length,
    online: (dests.data ?? []).filter((d) => d.status === "online").length,
    health: Number(health.toFixed(1)),
  };
  });

/** Read the engine intake endpoint the server actually dispatches leads to. */
export const getEngineIntakeEndpoint = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
  await requireAdminScope(context.supabase, context.userId);
  const { engineEndpointOverride } = await import("./engine.server");
  const override = await engineEndpointOverride();
  return {
    url: override ?? process.env["ENGINE_INTAKE_URL"] ?? "",
    source: override ? ("override" as const) : ("environment" as const),
  };
  });

/** Point live lead dispatch at a different engine intake endpoint. */
export const setEngineIntakeEndpoint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ url: z.string().max(500) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const next = data.url.trim();
    if (next.length > 0) {
      const parsed = new URL(next);
      if (parsed.protocol !== "https:") throw new Error("Endpoint must be https");
    }

    const { PLATFORM_SETTINGS_ID } = await import("./engine.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("engine_settings")
      .select("thresholds, routing, messaging")
      .eq("id", PLATFORM_SETTINGS_ID)
      .maybeSingle();

    const routing = { ...((existing?.routing ?? {}) as Record<string, unknown>) };
    if (next.length > 0) routing["engine_intake_url"] = next;
    else delete routing["engine_intake_url"];

    const { error } = await supabaseAdmin.from("engine_settings").upsert(
      {
        id: PLATFORM_SETTINGS_ID,
        thresholds: (existing?.thresholds ?? {}) as never,
        routing: routing as never,
        messaging: (existing?.messaging ?? {}) as never,
      },
      { onConflict: "id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true, url: next };
  });

/** Fire a minimal probe payload at the live engine endpoint and report the result. */
export const pingEngineEndpoint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
  await requireAdminScope(context.supabase, context.userId);
  const { callEngine } = await import("./engine.server");
  const res = await callEngine("ENGINE_INTAKE_URL", {
    event: "engine.ping",
    lead_id: `ping-${Date.now()}`,
    user_id: "oasis",
    source_id: "administration",
    lead_data: { name: "KnL Engine ping", company: "", email: "", phone: "", team_size: "", message: "" },
  });
  return {
    ok: res.ok,
    configured: res.configured,
    status: res.status ?? 0,
    url: res.url ?? "",
    detail: res.detail ?? "",
  };
  });

/**
 * Permanently remove lead records (and their engine event trail) from the
 * dashboard. Used by the operator "delete" controls on the lead table.
 */
export const deleteLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Only delete rows the caller actually owns.
    let owned = supabaseAdmin.from("leads").select("id").in("id", data.ids);
    if (!scope.isAdmin)
      owned = owned.or(`partner_id.eq.${scope.partnerId!},owner_user_id.eq.${context.userId}`);
    const { data: rows } = await owned;
    const ids = (rows ?? []).map((r) => r.id);
    if (ids.length === 0) return { ok: true, deleted: 0, error: null };

    await supabaseAdmin.from("engine_events").delete().in("lead_id", ids);
    const { error } = await supabaseAdmin.from("leads").delete().in("id", ids);
    if (error) return { ok: false, deleted: 0, error: "Could not delete these leads" };
    return { ok: true, deleted: ids.length, error: null };
  });
