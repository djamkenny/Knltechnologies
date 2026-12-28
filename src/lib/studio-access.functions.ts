import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Rpc = { rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: unknown }> };

async function isAdmin(context: { supabase: unknown; userId: string }) {
  const { data } = await (context.supabase as unknown as Rpc).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return !!data;
}
async function requireAdmin(context: { supabase: unknown; userId: string }) {
  if (!(await isAdmin(context))) throw new Error("Only KnL admins can manage Studio testers.");
}
async function requireStudio(context: { supabase: unknown; userId: string }) {
  const { data } = await (context.supabase as unknown as Rpc).rpc("has_studio_access", { _user_id: context.userId });
  if (!data) throw new Error("You don't have access to KNL Studio.");
}
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

// ---------------- access ----------------
export const getStudioAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const adminUser = await isAdmin(context);
    if (adminUser) return { access: true, role: "admin" as const };
    const { data } = await (context.supabase as unknown as Rpc).rpc("has_studio_access", { _user_id: context.userId });
    if (data) {
      const sb = await admin();
      await sb.from("studio_members").update({ status: "active" }).eq("user_id", context.userId).eq("status", "invited");
    }
    return { access: !!data, role: "tester" as const };
  });

// ---------------- tester management (admin) ----------------
export const listStudioTesters = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const sb = await admin();
    const { data: members } = await sb.from("studio_members").select("*").order("created_at", { ascending: false });
    const { data: usage } = await sb.from("studio_usage").select("owner_id, kind, status").gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString());
    const { data: keys } = await sb.from("studio_provider_keys").select("owner_id, provider");
    return (members ?? []).map((m) => {
      const u = (usage ?? []).filter((x) => x.owner_id === m.user_id);
      return {
        ...m,
        keys: (keys ?? []).filter((k) => k.owner_id === m.user_id).map((k) => k.provider),
        usage: {
          plans: u.filter((x) => x.kind === "plan" || x.kind === "outline").length,
          frames: u.filter((x) => x.kind === "frame" && x.status === "ok").length,
          videos: u.filter((x) => x.kind === "video" && x.status === "started").length,
          failures: u.filter((x) => x.status === "failed").length,
        },
      };
    });
  });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function inviteEmail(sb: any, email: string, origin: string, invitedBy: string) {
  const redirectTo = `${origin}/studio-invite`;
  let userId: string | null = null;
  const invited = await sb.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (invited.data.user) userId = invited.data.user.id;
  else {
    // Already registered: look them up and send a magic sign-in link instead.
    const { data: list } = await sb.auth.admin.listUsers({ perPage: 1000 });
    userId = list?.users.find((u: { email?: string; id: string }) => u.email?.toLowerCase() === email)?.id ?? null;
    if (!userId) return { ok: false, error: invited.error?.message ?? "Invite failed." };
    await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}/studio`, shouldCreateUser: false } });
  }
  const { error } = await sb.from("studio_members").upsert({ user_id: userId, email, status: "invited", invited_by: invitedBy });
  if (error) return { ok: false, error: error.message };
  return { ok: true, error: null };
}

export const inviteStudioTester = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ email: z.string().trim().toLowerCase().email().max(200), origin: z.string().url().max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    return inviteEmail(await admin(), data.email, data.origin, context.userId);
  });

// ---------------- public trial requests ----------------
export const requestStudioAccess = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().toLowerCase().email().max(200),
    phone: z.string().trim().max(40).optional(),
    useCase: z.string().trim().max(1000).optional(),
    applicantType: z.enum(["creator", "business", "agency", "filmmaker", "other"]),
    businessType: z.string().trim().max(120).optional(),
    organization: z.string().trim().max(160).optional(),
    location: z.string().trim().max(120).optional(),
    socialLinks: z.string().trim().max(500).optional(),
    audienceSize: z.string().trim().max(40).optional(),
    contentTypes: z.string().trim().max(300).optional(),
    experience: z.string().trim().max(40).optional(),
    referral: z.string().trim().max(120).optional(),
  }).parse(i))
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: existing } = await sb.from("studio_access_requests").select("id").eq("email", data.email).eq("status", "pending").maybeSingle();
    if (existing) return { ok: true };
    const n = (v?: string) => v || null;
    const { error } = await sb.from("studio_access_requests").insert({
      name: data.name, email: data.email, phone: n(data.phone), use_case: n(data.useCase),
      applicant_type: data.applicantType, business_type: n(data.businessType), organization: n(data.organization),
      location: n(data.location), social_links: n(data.socialLinks), audience_size: n(data.audienceSize),
      content_types: n(data.contentTypes), experience: n(data.experience), referral: n(data.referral),
    });
    if (error) return { ok: false, error: "Could not send your request. Please try again." };
    return { ok: true };
  });

export const listStudioRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { data } = await (await admin()).from("studio_access_requests").select("*").order("created_at", { ascending: false }).limit(300);
    return data ?? [];
  });

export const reviewStudioRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), action: z.enum(["approve", "decline"]), origin: z.string().url().max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const sb = await admin();
    const { data: req } = await sb.from("studio_access_requests").select("*").eq("id", data.id).maybeSingle();
    if (!req) return { ok: false, error: "Request not found." };
    if (data.action === "approve") {
      const r = await inviteEmail(sb, req.email, data.origin, context.userId);
      if (!r.ok) return r;
    }
    await sb.from("studio_access_requests").update({ status: data.action === "approve" ? "approved" : "declined", reviewed_at: new Date().toISOString() }).eq("id", data.id);
    return { ok: true, error: null };
  });

export const setStudioTesterStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid(), status: z.enum(["active", "suspended", "removed"]) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const sb = await admin();
    if (data.status === "removed") {
      await sb.from("studio_members").delete().eq("user_id", data.userId);
      await sb.from("studio_provider_keys").delete().eq("owner_id", data.userId);
    } else {
      await sb.from("studio_members").update({ status: data.status }).eq("user_id", data.userId);
    }
    return { ok: true };
  });

// ---------------- own provider keys ----------------
const provider = z.enum(["gemini", "openai", "anthropic", "stability", "fal", "ideogram", "runway", "luma", "kling"]);

export const listStudioKeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStudio(context);
    const sb = await admin();
    const { data } = await sb.from("studio_provider_keys").select("provider, last4, verified_at, updated_at").eq("owner_id", context.userId);
    return { keys: data ?? [], usesKnlAI: await isAdmin(context) };
  });

export const saveStudioKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ provider, key: z.string().trim().min(10).max(600) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireStudio(context);
    const { encryptKey, testProviderKey } = await import("@/lib/studio-providers.server");
    let verified = false;
    try {
      verified = await testProviderKey(data.provider, data.key);
    } catch (e) {
      return { ok: false, error: (e as Error).message, verified: false };
    }
    const sb = await admin();
    const now = new Date().toISOString();
    const { error } = await sb.from("studio_provider_keys").upsert({
      owner_id: context.userId, provider: data.provider, ciphertext: await encryptKey(data.key),
      last4: data.key.slice(-4), verified_at: verified ? now : null, updated_at: now,
    });
    return { ok: !error, error: error?.message ?? null, verified };
  });

export const testStudioKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ provider }).parse(i))
  .handler(async ({ data, context }) => {
    await requireStudio(context);
    const { getOwnKey, testProviderKey } = await import("@/lib/studio-providers.server");
    try {
      const own = await getOwnKey(context.userId, data.provider);
      const verified = await testProviderKey(data.provider, own.key);
      if (verified) {
        const sb = await admin();
        await sb.from("studio_provider_keys").update({ verified_at: new Date().toISOString() }).eq("owner_id", context.userId).eq("provider", data.provider);
      }
      return { ok: true, error: verified ? null : "Saved. This service has no free check, so it is tested on first use." };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  });

export const deleteStudioKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ provider }).parse(i))
  .handler(async ({ data, context }) => {
    await requireStudio(context);
    const sb = await admin();
    await sb.from("studio_provider_keys").delete().eq("owner_id", context.userId).eq("provider", data.provider);
    return { ok: true };
  });

// ---------------- per-job AI choice ----------------
const route = z.union([z.literal("auto"), z.literal("knl"), provider]);

export const getStudioPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStudio(context);
    const { data } = await (await admin()).from("studio_preferences").select("text_provider, image_provider, video_provider").eq("user_id", context.userId).maybeSingle();
    return { text: data?.text_provider ?? "auto", image: data?.image_provider ?? "auto", video: data?.video_provider ?? "auto" };
  });

export const saveStudioPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: route, image: route, video: route }).parse(i))
  .handler(async ({ data, context }) => {
    await requireStudio(context);
    const { studioProviders } = await import("@/lib/studio-credits");
    for (const job of ["text", "image", "video"] as const) {
      const choice = data[job];
      if (choice !== "auto" && choice !== "knl" && !studioProviders.find((p) => p.id === choice)?.jobs.includes(job))
        return { ok: false, error: `That service can't be used for ${job}.` };
    }
    const { error } = await (await admin()).from("studio_preferences").upsert({
      user_id: context.userId, text_provider: data.text, image_provider: data.image, video_provider: data.video, updated_at: new Date().toISOString(),
    });
    return { ok: !error, error: error?.message ?? null };
  });

// ---------------- account + USD credits ----------------
export const getStudioAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStudio(context);
    const sb = await admin();
    const [{ data: user }, { data: profile }, { data: wallet }, { data: ledger }, { data: purchases }] = await Promise.all([
      sb.auth.admin.getUserById(context.userId),
      sb.from("profiles").select("full_name").eq("id", context.userId).maybeSingle(),
      sb.from("studio_wallets").select("balance, pass_until").eq("user_id", context.userId).maybeSingle(),
      sb.from("studio_credit_ledger").select("id, delta, reason, created_at").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(20),
      sb.from("studio_credit_purchases").select("id, credits, amount, method, status, created_at").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(20),
    ]);
    return {
      email: user?.user?.email ?? "",
      fullName: (profile as { full_name?: string | null } | null)?.full_name ?? "",
      balance: wallet?.balance ?? 0,
      passUntil: wallet?.pass_until ?? null,
      unlimited: await isAdmin(context),
      ledger: ledger ?? [],
      purchases: (purchases ?? []).map((p) => ({ ...p, amount: Number(p.amount) })),
    };
  });

export const updateStudioName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ fullName: z.string().trim().min(1).max(120) }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await admin();
    const { error } = await sb.from("profiles").update({ full_name: data.fullName }).eq("id", context.userId);
    return { ok: !error, error: error?.message ?? null };
  });

export const buyStudioCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    pack_id: z.string().max(20),
    method: z.enum(["paystack", "stripe", "manual"]),
    note: z.string().trim().max(400).optional(),
    callback_url: z.string().url().max(500),
  }).parse(i))
  .handler(async ({ data, context }) => {
    await requireStudio(context);
    const { studioPacks, studioOwnKeyPass } = await import("@/lib/studio-credits");
    const pack = data.pack_id === studioOwnKeyPass.id
      ? { id: studioOwnKeyPass.id, credits: 0, price: studioOwnKeyPass.price }
      : studioPacks.find((p) => p.id === data.pack_id);
    if (!pack) return { ok: false, error: "Unknown pack.", checkout_url: null };
    if (data.method === "manual" && !data.note) return { ok: false, error: "Enter your payment reference.", checkout_url: null };
    const sb = await admin();
    const { data: user } = await sb.auth.admin.getUserById(context.userId);
    const email = user?.user?.email ?? "";
    const { data: row, error } = await sb.from("studio_credit_purchases").insert({
      user_id: context.userId, email, pack_id: pack.id, credits: pack.credits, amount: pack.price, currency: "USD",
      method: data.method, note: data.note ?? null,
    }).select("id").single();
    if (error || !row) return { ok: false, error: "Could not start the purchase.", checkout_url: null };
    if (data.method === "manual") return { ok: true, error: null, checkout_url: null };
    const { startAccountCheckout } = await import("@/lib/account-payments.server");
    return startAccountCheckout({ kind: "studio", id: row.id, method: data.method, amount: pack.price, currency: "USD", email, label: pack.credits === 0 ? "KnL Studio · 30-day own-API pass" : `KnL Studio · ${pack.credits} credits`, callback: data.callback_url, origin: new URL(getRequest().url).origin });
  });

export const verifyStudioPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ reference: z.string().regex(/^sc_[0-9a-f-]{36}$/) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireStudio(context);
    const id = data.reference.slice(3);
    const { data: row } = await (await admin()).from("studio_credit_purchases").select("user_id").eq("id", id).maybeSingle();
    if (!row || row.user_id !== context.userId) return { credited: false };
    const { verifyAccountPayment } = await import("@/lib/account-payments.server");
    return { credited: await verifyAccountPayment("studio", id) };
  });

// ---------------- admin: studio credits ----------------
export const listStudioCreditsAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const sb = await admin();
    const [{ data: wallets }, { data: purchases }] = await Promise.all([
      sb.from("studio_wallets").select("user_id, balance"),
      sb.from("studio_credit_purchases").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    const list = (purchases ?? []).map((p) => ({ ...p, amount: Number(p.amount) }));
    return {
      wallets: Object.fromEntries((wallets ?? []).map((w) => [w.user_id, w.balance])) as Record<string, number>,
      purchases: list,
      salesUsd: list.filter((p) => p.status === "paid").reduce((a, p) => a + p.amount, 0),
    };
  });

export const reviewStudioPurchase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), action: z.enum(["confirm", "decline"]) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const sb = await admin();
    if (data.action === "confirm") {
      const { data: ok } = await sb.rpc("studio_credits_complete_purchase", { _id: data.id, _ref: "manual" });
      return { ok: !!ok };
    }
    await sb.from("studio_credit_purchases").update({ status: "declined" }).eq("id", data.id).eq("status", "pending");
    return { ok: true };
  });

export const adjustStudioCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid(), amount: z.number().int().min(-100000).max(100000), reason: z.string().trim().min(1).max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await (await admin()).rpc("studio_credits_add", { _user: data.userId, _amount: data.amount, _reason: data.reason, _ref: "admin" });
    return { ok: !error, error: error?.message ?? null };
  });

// ---------------- cloud projects (RLS as the user) ----------------
type Sb = { from: (t: "studio_projects") => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export const listStudioProjects = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as Sb).from("studio_projects")
      .select("id, title, target_minutes, data, updated_at").eq("owner_id", context.userId).order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    // Serialize the free-form project JSON as text so it crosses the RPC boundary safely.
    return ((data ?? []) as { id: string; title: string; target_minutes: number; data: unknown; updated_at: string }[])
      .map((r) => ({ ...r, data: typeof r.data === "string" ? r.data : JSON.stringify(r.data ?? {}) }));
  });

export const saveStudioProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    id: z.string().uuid().optional(),
    title: z.string().max(200),
    target_minutes: z.number().int().min(1).max(20),
    data: z.record(z.string(), z.unknown()),
  }).parse(i))
  .handler(async ({ data, context }) => {
    if (JSON.stringify(data.data).length > 4_000_000) throw new Error("This project is too large to save.");
    const row = { owner_id: context.userId, title: data.title || "Untitled production", target_minutes: data.target_minutes, data: data.data };
    const sb = context.supabase as Sb;
    const res = data.id
      ? await sb.from("studio_projects").update(row).eq("id", data.id).select("id").single()
      : await sb.from("studio_projects").insert(row).select("id").single();
    if (res.error) throw new Error(res.error.message);
    return { id: res.data.id as string };
  });

export const deleteStudioProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await (context.supabase as Sb).from("studio_projects").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
