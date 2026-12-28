/**
 * Server-only helpers that read back the rows the automation engine has
 * delivered into a customer's configured destination (currently Google Sheets).
 */

export interface DestinationRows {
  headers: string[];
  rows: string[][];
}

/** Minimal RFC4180 CSV parser (handles quoted fields and embedded newlines). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

/**
 * Read a Google Sheet through its CSV export endpoint. Requires the sheet to be
 * shared as "anyone with the link can view".
 */
export async function readGoogleSheet(
  spreadsheetId: string,
  tab: string | null,
): Promise<{ ok: true; data: DestinationRows } | { ok: false; error: string }> {
  const url =
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv` +
    (tab ? `&sheet=${encodeURIComponent(tab)}` : "");

  try {
    const res = await fetch(url, { headers: { Accept: "text/csv" } });
    if (!res.ok) {
      return {
        ok: false,
        error:
          res.status === 404
            ? "Spreadsheet not found — check the spreadsheet ID and tab name."
            : `Sheet responded ${res.status}. Share the sheet as "anyone with the link can view".`,
      };
    }
    const text = await res.text();
    if (text.trimStart().startsWith("<")) {
      return {
        ok: false,
        error: 'Sheet is private — share it as "anyone with the link can view" to mirror rows here.',
      };
    }
    const table = parseCsv(text);
    if (table.length === 0) return { ok: true, data: { headers: [], rows: [] } };
    const [headers, ...rows] = table;
    return { ok: true, data: { headers: headers ?? [], rows: rows.slice(-100).reverse() } };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/**
 * Extract a spreadsheet id + optional sheet gid from a Google Sheets shareable
 * URL (or accept a bare spreadsheet id).
 */
export function parseSheetShareUrl(
  input: string,
): { ok: true; spreadsheetId: string; gid: string | null } | { ok: false; error: string } {
  const value = input.trim();
  if (!value) return { ok: false, error: "Paste a shareable link." };

  if (/^[a-zA-Z0-9-_]{20,}$/.test(value)) {
    return { ok: true, spreadsheetId: value, gid: null };
  }

  const idMatch = value.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!idMatch?.[1]) {
    return {
      ok: false,
      error: "That does not look like a Google Sheets link (expected .../spreadsheets/d/<id>/...).",
    };
  }
  const gidMatch = value.match(/[#?&]gid=([0-9]+)/);
  return { ok: true, spreadsheetId: idMatch[1], gid: gidMatch?.[1] ?? null };
}

/** Read a sheet through the CSV export endpoint using a share URL. */
export async function readSheetFromShareUrl(
  shareUrl: string,
): Promise<{ ok: true; data: DestinationRows } | { ok: false; error: string }> {
  const parsed = parseSheetShareUrl(shareUrl);
  if (!parsed.ok) return parsed;

  const url =
    `https://docs.google.com/spreadsheets/d/${parsed.spreadsheetId}/gviz/tq?tqx=out:csv` +
    (parsed.gid ? `&gid=${parsed.gid}` : "");

  try {
    const res = await fetch(url, { headers: { Accept: "text/csv" } });
    if (!res.ok) {
      return {
        ok: false,
        error:
          res.status === 404
            ? "Spreadsheet not found — check the link."
            : `Sheet responded ${res.status}. Share it as "anyone with the link can view".`,
      };
    }
    const text = await res.text();
    if (text.trimStart().startsWith("<")) {
      return {
        ok: false,
        error: 'Sheet is private — share it as "anyone with the link can view".',
      };
    }
    const table = parseCsv(text);
    if (table.length === 0) return { ok: true, data: { headers: [], rows: [] } };
    const [headers, ...rows] = table;
    return { ok: true, data: { headers: headers ?? [], rows: rows.slice(-200).reverse() } };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

export interface MirrorSourceRecord {
  id: string;
  label: string;
  url: string;
}

const MIRROR_KEY = "mirror_sources";

export async function loadMirrorSources(settingsId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("engine_settings")
    .select("routing")
    .eq("id", settingsId)
    .maybeSingle();
  const routing = (data?.routing as Record<string, unknown>) ?? {};
  const raw = Array.isArray(routing[MIRROR_KEY]) ? (routing[MIRROR_KEY] as unknown[]) : [];
  const sources: MirrorSourceRecord[] = raw
    .filter((s): s is Record<string, unknown> => typeof s === "object" && s !== null)
    .map((s) => ({
      id: String(s['id'] ?? crypto.randomUUID()),
      label: String(s['label'] ?? "Destination mirror"),
      url: String(s['url'] ?? ""),
    }))
    .filter((s) => s.url.length > 0);
  return { supabaseAdmin, routing, sources };
}

export async function persistMirrorSources(
  supabaseAdmin: Awaited<ReturnType<typeof loadMirrorSources>>["supabaseAdmin"],
  routing: Record<string, unknown>,
  sources: MirrorSourceRecord[],
  settingsId: string,
) {
  await supabaseAdmin
    .from("engine_settings")
    .upsert({ id: settingsId, routing: { ...routing, [MIRROR_KEY]: sources } as unknown as Record<string, never> });
}

