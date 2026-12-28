/**
 * Ephemeral in-memory buffer of leads processed by the automation engine.
 *
 * Nothing here is persisted: entries live in the server worker's memory and
 * expire automatically after TTL_MS. This is intentionally volatile — it is a
 * live window on what the engine reported, not a record of it.
 */

export const ENGINE_BUFFER_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_ENTRIES = 200;

export interface EngineLead {
  leadId: string;
  stage: string;
  score: number | null;
  tier: number | null;
  routedTo: string | null;
  message: string | null;
  reasoning: string[];
  name: string | null;
  company: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  userId: string | null;
  sourceId: string | null;
  raw: Record<string, unknown>;
  receivedAt: string;
  expiresAt: string;
}

type Store = Map<string, EngineLead>;

const globalRef = globalThis as typeof globalThis & { __oasisEngineBuffer?: Store };
const store: Store = (globalRef.__oasisEngineBuffer ??= new Map());

function prune() {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (new Date(entry.expiresAt).getTime() <= now) store.delete(key);
  }
  if (store.size > MAX_ENTRIES) {
    const ordered = [...store.entries()].sort(
      (a, b) => new Date(a[1].receivedAt).getTime() - new Date(b[1].receivedAt).getTime(),
    );
    for (const [key] of ordered.slice(0, store.size - MAX_ENTRIES)) store.delete(key);
  }
}

const str = (v: unknown): string | null => {
  if (typeof v === "string" && v.trim()) return v.trim().slice(0, 300);
  if (typeof v === "number") return String(v);
  return null;
};

function pick(body: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const direct = str(body[k]);
    if (direct) return direct;
  }
  const nested = body['lead'] ?? body['data'] ?? body['payload'];
  if (nested && typeof nested === "object") {
    for (const k of keys) {
      const v = str((nested as Record<string, unknown>)[k]);
      if (v) return v;
    }
  }
  return null;
}

/** Record (or merge) whatever the engine sent for a lead. */
export function rememberEngineLead(input: {
  leadId: string;
  stage: string;
  score: number | null;
  tier: number | null;
  routedTo: string | null;
  reasoning: string[] | null;
  message: string | null;
  userId: string | null;
  sourceId: string | null;
  body: Record<string, unknown>;
}): EngineLead {
  prune();
  const now = Date.now();
  const prev = store.get(input.leadId);

  const entry: EngineLead = {
    leadId: input.leadId,
    stage: input.stage,
    score: input.score ?? prev?.score ?? null,
    tier: input.tier ?? prev?.tier ?? null,
    routedTo: input.routedTo ?? prev?.routedTo ?? null,
    message: input.message ?? prev?.message ?? null,
    reasoning: input.reasoning ?? prev?.reasoning ?? [],
    name: pick(input.body, ["name", "contact_name", "full_name"]) ?? prev?.name ?? null,
    company: pick(input.body, ["company", "company_name", "organisation"]) ?? prev?.company ?? null,
    email: pick(input.body, ["email", "email_address"]) ?? prev?.email ?? null,
    phone: pick(input.body, ["phone", "phone_number"]) ?? prev?.phone ?? null,
    source: pick(input.body, ["source", "channel"]) ?? prev?.source ?? null,
    userId: input.userId ?? prev?.userId ?? null,
    sourceId: input.sourceId ?? prev?.sourceId ?? null,
    raw: { ...(prev?.raw ?? {}), ...input.body },
    receivedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ENGINE_BUFFER_TTL_MS).toISOString(),
  };

  store.set(input.leadId, entry);
  return entry;
}

/** Non-expired engine leads, newest first. */
export function listEngineLeadsFromBuffer(): EngineLead[] {
  prune();
  return [...store.values()].sort(
    (a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
  );
}
