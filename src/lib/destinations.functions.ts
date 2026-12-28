import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireScope, settingsIdFor } from "@/lib/account-scope.server";

export interface DestinationView {
  provider: string;
  label: string;
  status: string;
  tiers: number[];
  summary: { key: string; value: string }[];
  headers: string[];
  rows: string[][];
  error: string | null;
}

/**
 * Every configured destination plus, where the provider can be read back
 * (Google Sheets), the records the engine has actually delivered into it.
 */
export const listDestinationRecords = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<DestinationView[]> => {
    let scope;
    try {
      scope = await requireScope(context.supabase, context.userId);
    } catch {
      return [];
    }
    if (!scope.partnerId) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { readGoogleSheet } = await import("@/lib/destinations.server");

    const [{ data: integrations }, { data: settings }] = await Promise.all([
      supabaseAdmin
        .from("integrations")
        .select("provider, label, status, config")
        .eq("kind", "destination")
        .eq("partner_id", scope.partnerId),
      supabaseAdmin
        .from("engine_settings")
        .select("routing")
        .eq("id", settingsIdFor(scope))
        .maybeSingle(),
    ]);

    const routing = (settings?.routing as Record<string, unknown>) ?? {};

    return Promise.all(
      (integrations ?? []).map(async (integration) => {
        const config = (integration.config as Record<string, unknown>) ?? {};
        const tiers = [1, 2, 3].filter((tier) => {
          const target = routing[`tier${tier}`] ?? routing[`tier_${tier}`] ?? routing['default'];
          return (
            typeof target === "string" &&
            (target.toLowerCase() === integration.provider.toLowerCase() ||
              target.toLowerCase() === integration.label.toLowerCase() ||
              target.toLowerCase().includes(integration.provider.toLowerCase()))
          );
        });

        const summary = Object.entries(config)
          .filter(([, v]) => typeof v === "string" || typeof v === "number" || Array.isArray(v))
          .map(([key, value]) => ({
            key: key.replace(/_/g, " "),
            value: Array.isArray(value) ? value.join(", ") : String(value),
          }));

        const view: DestinationView = {
          provider: integration.provider,
          label: integration.label,
          status: integration.status,
          tiers,
          summary,
          headers: [],
          rows: [],
          error: null,
        };

        const spreadsheetId =
          typeof config['spreadsheet_id'] === "string" ? config['spreadsheet_id'] : null;

        if (spreadsheetId) {
          const tab = typeof config['tab'] === "string" ? config['tab'] : null;
          const result = await readGoogleSheet(spreadsheetId, tab).catch(() => ({ ok: false as const, error: "Could not read this sheet right now." }));
          if (result.ok) {
            view.headers = result.data.headers;
            view.rows = result.data.rows;
          } else {
            view.error = result.error;
          }
        } else {
          view.error = "This destination cannot be read back — delivery status is reported by the engine.";
        }

        return view;
      }),
    );
  });

export interface MirrorSource {
  id: string;
  label: string;
  url: string;
}

export interface MirrorSourceView extends MirrorSource {
  headers: string[];
  rows: string[][];
  error: string | null;
}

/** Configured shareable destination URLs plus the rows read back from each. */
export const listMirrorSources = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MirrorSourceView[]> => {
    const scope = await requireScope(context.supabase, context.userId);
    const { loadMirrorSources, readSheetFromShareUrl } = await import(
      "@/lib/destinations.server"
    );
    const { sources } = await loadMirrorSources(settingsIdFor(scope));

    return Promise.all(
      sources.map(async (source) => {
        const result = await readSheetFromShareUrl(source.url);
        return result.ok
          ? { ...source, headers: result.data.headers, rows: result.data.rows, error: null }
          : { ...source, headers: [], rows: [], error: result.error };
      }),
    );
  });

/** Add or update a shareable destination URL. */
export const saveMirrorSource = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id?: string; label: string; url: string }) => input)
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const settingsId = settingsIdFor(scope);
    const { parseSheetShareUrl, loadMirrorSources, persistMirrorSources } = await import(
      "@/lib/destinations.server"
    );
    const parsed = parseSheetShareUrl(data.url);
    if (!parsed.ok) return { ok: false as const, error: parsed.error };

    const { supabaseAdmin, routing, sources } = await loadMirrorSources(settingsId);
    const id = data.id ?? crypto.randomUUID();
    const entry: MirrorSource = {
      id,
      label: data.label.trim() || "Destination mirror",
      url: data.url.trim(),
    };
    const next = sources.some((s) => s.id === id)
      ? sources.map((s) => (s.id === id ? entry : s))
      : [...sources, entry];

    await persistMirrorSources(supabaseAdmin, routing, next, settingsId);
    return { ok: true as const, error: null };
  });

/** Remove a configured shareable destination URL. */
export const removeMirrorSource = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const scope = await requireScope(context.supabase, context.userId);
    const settingsId = settingsIdFor(scope);
    const { loadMirrorSources, persistMirrorSources } = await import(
      "@/lib/destinations.server"
    );
    const { supabaseAdmin, routing, sources } = await loadMirrorSources(settingsId);
    await persistMirrorSources(
      supabaseAdmin,
      routing,
      sources.filter((s) => s.id !== data.id),
      settingsId,
    );
    return { ok: true as const };
  });
