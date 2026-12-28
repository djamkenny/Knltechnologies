/**
 * Self-registered, email-verified users get their own empty Business OS
 * workspace (partner + business profile) the first time they arrive, so they
 * can use the dashboard before Business Setup. Admins never get one, and team
 * workers never get one either: staff work from Admin → Team and are not
 * clients, so a worker's login must not add a row to the clients table.
 */
export interface WorkspaceUser {
  isAdmin: boolean;
  isWorker: boolean;
  /** Set by the store-approval flow, where an admin explicitly asked for the account. */
  force?: boolean | undefined;
}

/** Staff are not clients: only a merchant login gets its own business account. */
export function mayCreateWorkspace(u: WorkspaceUser): boolean {
  if (u.isAdmin) return false;
  return !u.isWorker || u.force === true;
}

/** A login belongs to the team when it has joined, or was invited, as staff. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function isTeamWorker(sb: any, userId: string, email: string): Promise<boolean> {
  const [{ data: linked }, { data: invited }] = await Promise.all([
    sb.from("client_team").select("id").eq("user_id", userId).limit(1).maybeSingle(),
    sb.from("client_team").select("id").ilike("email", email).is("user_id", null).limit(1).maybeSingle(),
  ]);
  return Boolean(linked || invited);
}

export async function ensureWorkspace(userId: string, opts: { force?: boolean } = {}): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: prof } = await supabaseAdmin.from("profiles").select("partner_id").eq("id", userId).maybeSingle();
  if (prof?.partner_id) return prof.partner_id as string;
  // HR agency recruiters/employees belong to their agency, never get their own business account.
  const { data: hrSeat } = await supabaseAdmin.from("hr_members").select("id").eq("user_id", userId).maybeSingle();
  if (hrSeat) return null;

  const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  const isAdmin = (roles ?? []).some((r: { role: string }) => r.role === "admin");
  if (isAdmin) return null;

  const { data: u } = await supabaseAdmin.auth.admin.getUserById(userId);
  const user = u?.user;
  if (!user?.email || !user.email_confirmed_at) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const meta = (user.user_metadata ?? {}) as any;
  const email = user.email.toLowerCase();

  const { data: app } = await supabaseAdmin
    .from("seller_applications")
    .select("full_name, business_name, phone, city, region, industry, store_plan")
    .eq("email", email)
    .maybeSingle();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a = (app ?? {}) as any;

  if (!mayCreateWorkspace({ isAdmin, isWorker: await isTeamWorker(supabaseAdmin, userId, email), force: opts.force })) return null;

  const name = String(a.business_name || meta.business_name || meta.contact_name || email.split("@")[0]).slice(0, 120);
  const contact = String(a.full_name || meta.contact_name || "") || null;
  const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 50) || "business";
  const slug = `${slugBase}-${userId.slice(0, 6)}`;
  const plan = ["ignite", "engine", "enterprise"].includes(a.store_plan || meta.store_plan) ? (a.store_plan || meta.store_plan) : "ignite";

  let partnerId: string | null = null;
  const { data: existing } = await supabaseAdmin.from("partners").select("id").eq("slug", slug).maybeSingle();
  if (existing) partnerId = existing.id as string;
  else {
    const { data: p, error } = await supabaseAdmin
      .from("partners")
      .insert({ name, slug, contact_name: contact, contact_email: email, sector: a.industry || meta.industry || null, plan, plan_price: 0, status: "onboarding", management_mode: "self_managed" } as never)
      .select("id")
      .single();
    if (error || !p) return null;
    partnerId = (p as { id: string }).id;
  }

  await supabaseAdmin.from("profiles").upsert({ id: userId, email, full_name: contact, partner_id: partnerId } as never, { onConflict: "id" });
  await supabaseAdmin.from("business_profiles").upsert(
    {
      partner_id: partnerId,
      industry: a.industry || meta.industry || "",
      location: [a.city || meta.city, a.region || meta.region].filter(Boolean).join(", ") || "Accra, Ghana",
      account: { name: contact ?? "", phone: a.phone || meta.phone || "", whatsapp: a.phone || meta.phone || "", city: a.city || meta.city || "" },
    } as never,
    { onConflict: "partner_id", ignoreDuplicates: true },
  );
  return partnerId;
}
