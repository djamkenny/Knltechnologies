/**
 * Resolves which partner account the signed-in user may act on.
 * KnL admins (user_roles.role = 'admin') may act on any account;
 * everyone else is locked to the partner linked to their profile.
 *
 * Internal accounts (partners.is_internal — KnL Technology's own workspace)
 * are admin-only: a non-admin login pointed at one resolves to no account.
 */
export interface CallerScope {
  userId: string;
  partnerId: string | null;
  isAdmin: boolean;
  isInternal: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function resolveCallerScope(supabase: any, userId: string): Promise<CallerScope> {
  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("partner_id").eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
  ]);

  const isAdmin = (roles ?? []).some((r: { role: string }) => r.role === "admin");
  let partnerId = (profile?.partner_id as string | null) ?? null;
  let isInternal = false;

  if (partnerId) {
    const { data: partner } = await supabase
      .from("partners")
      .select("is_internal")
      .eq("id", partnerId)
      .maybeSingle();
    isInternal = Boolean(partner?.is_internal);
    if (isInternal && !isAdmin) partnerId = null;
  }

  return { userId, partnerId, isAdmin, isInternal: isInternal && isAdmin };
}

/**
 * Same as resolveCallerScope, but refuses callers whose login is not linked to
 * an account yet — used by every engine data function so a signed-in user can
 * never fall through to unscoped (all-accounts) reads.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function requireScope(supabase: any, userId: string): Promise<CallerScope> {
  const scope = await resolveCallerScope(supabase, userId);
  if (!scope.isAdmin && !scope.partnerId)
    throw new Error("Your login is not linked to an account yet.");
  return scope;
}

/** KnL staff only. Throws for every partner login. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function requireAdminScope(supabase: any, userId: string): Promise<CallerScope> {
  const scope = await resolveCallerScope(supabase, userId);
  if (!scope.isAdmin) throw new Error("Administrator access required.");
  return scope;
}

/** The engine_settings row id that belongs to this caller's account. */
export function settingsIdFor(scope: CallerScope): string {
  return scope.partnerId ?? "default";
}

/** Returns an error message when the caller may not touch the given partner. */
export function assertPartnerAccess(scope: CallerScope, partnerId: string | null): string | null {
  if (scope.isAdmin) return null;
  if (!scope.partnerId) return "Your login is not linked to a partner account yet.";
  // Unlinked (partner_id null) rows belong to KnL staff only.
  if (!partnerId || partnerId !== scope.partnerId)
    return "You can only access your own account.";
  return null;
}
