/**
 * Server-side plan enforcement.
 *
 * Every write path that consumes a metered resource (content pieces,
 * destinations, integrations, Mall listings, team seats) resolves the caller's
 * plan here and refuses politely when the tier is already at its ceiling.
 * Admins and the internal KnL workspace are always unlimited.
 */
import {
  UNLIMITED,
  entitlementsFor,
  limitsFor,
  planOf,
  type EngineFeature,
  type LimitKey,
  type PlanLimits,
  type PlanUsage,
} from "@/lib/plans";
import type { CallerScope } from "@/lib/account-scope.server";

export class PlanLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanLimitError";
  }
}

export interface PlanContext {
  plan: string;
  internal: boolean;
  partnerId: string | null;
  limits: PlanLimits;
  features: EngineFeature[];
}

/** Reads the caller's plan off their partner record. */
export async function planContextFor(scope: CallerScope): Promise<PlanContext> {
  const internal = scope.isAdmin || scope.isInternal;
  if (!scope.partnerId) {
    return {
      plan: "engine",
      internal,
      partnerId: null,
      limits: limitsFor(null, internal),
      features: internal ? entitlementsFor(null, true).features : [],
    };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("partners")
    .select("plan, is_internal, plan_price")
    .eq("id", scope.partnerId)
    .maybeSingle();

  const row = (data ?? {}) as { plan?: string | null; is_internal?: boolean | null; plan_price?: number | null };
  const unlimited = internal || Boolean(row.is_internal);
  const plan = String(row.plan ?? "engine");
  const { modulesForPartner } = await import("./business-modules.server");
  const modules = await modulesForPartner(scope.partnerId);
  const features = unlimited ? entitlementsFor(plan,true).features : Number(row.plan_price) > 0 ? entitlementsFor(plan,false).features.filter(feature => feature !== "store" || modules.enabled.includes("store")).filter(feature => !["content","ai_content"].includes(feature) || modules.enabled.includes("content")) : [];
  return {
    plan,
    internal: unlimited,
    partnerId: scope.partnerId,
    limits: limitsFor(plan, unlimited),
    features,
  };
}

function upgradeHint(ctx: PlanContext): string {
  return ctx.plan === "enterprise"
    ? "Contact KnL to raise this limit."
    : `Upgrade from ${planOf(ctx.plan).name} on Plan & billing to raise this limit.`;
}

/** Throws when the plan does not include a capability at all. */
export function assertFeature(ctx: PlanContext, feature: EngineFeature, what: string): void {
  if (ctx.internal || ctx.features.includes(feature)) return;
  throw new PlanLimitError(`${what} is not part of the ${planOf(ctx.plan).name} plan. ${upgradeHint(ctx)}`);
}

/** Throws when adding one more of `key` would exceed the plan ceiling. */
export function assertWithinLimit(
  ctx: PlanContext,
  key: LimitKey,
  used: number,
  what: string,
): void {
  const limit = ctx.limits[key];
  if (limit === UNLIMITED) return;
  if (used < limit) return;
  throw new PlanLimitError(
    limit === 0
      ? `${what} is not available on the ${planOf(ctx.plan).name} plan. ${upgradeHint(ctx)}`
      : `Your ${planOf(ctx.plan).name} plan allows ${limit} ${what}. ${upgradeHint(ctx)}`,
  );
}

export function monthStartIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function countRows(query: any): Promise<number> {
  const { count } = await query;
  return Number(count ?? 0);
}

/** Current consumption for a partner, used by both enforcement and the meters. */
export async function usageFor(partnerId: string | null, userId?: string): Promise<PlanUsage> {
  if (!partnerId) return {};
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [content, destinations, integrations, seats] = await Promise.all([
    countRows(
      supabaseAdmin
        .from("content_items")
        .select("id", { count: "exact", head: true })
        .eq("partner_id", partnerId)
        .gte("created_at", monthStartIso()),
    ),
    countRows(
      supabaseAdmin
        .from("integrations")
        .select("id", { count: "exact", head: true })
        .eq("partner_id", partnerId)
        .eq("kind", "destination"),
    ),
    countRows(
      supabaseAdmin
        .from("integrations")
        .select("id", { count: "exact", head: true })
        .eq("partner_id", partnerId)
        .neq("kind", "destination"),
    ),
    countRows(
      supabaseAdmin
        .from("engine_access")
        .select("id", { count: "exact", head: true })
        .eq("partner_id", partnerId)
        .neq("status", "revoked"),
    ),
  ]);

  let listings = 0;
  if (userId) {
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
    const { data: store } = await admin
      .from("storefronts")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    const storeId = (store as { id?: string } | null)?.id;
    if (storeId) {
      listings = await countRows(
        admin
          .from("store_services")
          .select("id", { count: "exact", head: true })
          .eq("store_id", storeId),
      );
    }
  }

  return {
    content_per_month: content,
    destinations,
    integrations,
    seats,
    listings,
  };
}

/** Which limits a prospective plan would already be over. */
export function downgradeConflicts(
  usage: PlanUsage,
  limits: PlanLimits,
): { key: LimitKey; used: number; limit: number }[] {
  const keys: LimitKey[] = ["content_per_month", "destinations", "integrations", "seats", "listings"];
  return keys
    .map((key) => ({ key, used: usage[key] ?? 0, limit: limits[key] }))
    .filter((r) => r.limit !== UNLIMITED && r.used > r.limit);
}
