import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  assertPartnerAccess,
  requireAdminScope,
  resolveCallerScope,
} from "@/lib/account-scope.server";
import {
  FREE_POST_ALLOWANCE,
  brandGaps,
  briefGaps,
  emptyBrand,
  packOf,
  type BrandProfile,
  type CreditState,
  type PostBrief,
} from "@/lib/social";

export interface CreditOrder {
  id: string;
  created_at: string;
  partner_id: string;
  pack: string;
  credits: number;
  amount: number;
  currency: string;
  status: string;
  reference: string | null;
  notes: string | null;
  paid_at: string | null;
}

export interface SocialPost {
  id: string;
  created_at: string;
  partner_id: string | null;
  title: string;
  channel: string;
  format: string;
  topic: string | null;
  body: string | null;
  status: string;
  scheduled_for: string | null;
  approved_at: string | null;
  automation_status: string;
  dispatched_at: string | null;
  spec: Record<string, string>;
}

export interface SocialStudio {
  partner_id: string | null;
  brand: BrandProfile | null;
  credits: CreditState;
  orders: CreditOrder[];
  posts: SocialPost[];
}

const zeroCredits: CreditState = {
  free_allowance: FREE_POST_ALLOWANCE,
  free_used: 0,
  credits_balance: 0,
};

/** Everything the social studio renders in one round trip. */
export const getSocialStudio = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SocialStudio> => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"content");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const partnerId = scope.partnerId;
    if (!partnerId) {
      return { partner_id: null, brand: null, credits: zeroCredits, orders: [], posts: [] };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: brand }, { data: credits }, { data: orders }, { data: posts }] =
      await Promise.all([
        supabaseAdmin.from("brand_profiles").select("*").eq("partner_id", partnerId).maybeSingle(),
        supabaseAdmin.from("content_credits").select("*").eq("partner_id", partnerId).maybeSingle(),
        supabaseAdmin
          .from("credit_orders")
          .select("*")
          .eq("partner_id", partnerId)
          .order("created_at", { ascending: false })
          .limit(20),
        supabaseAdmin
          .from("content_items")
          .select("*")
          .eq("partner_id", partnerId)
          .eq("format", "social")
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

    return {
      partner_id: partnerId,
      brand: (brand as unknown as BrandProfile) ?? null,
      credits: (credits as unknown as CreditState) ?? zeroCredits,
      orders: (orders ?? []) as unknown as CreditOrder[],
      posts: (posts ?? []) as unknown as SocialPost[],
    };
  });

const brandSchema = z.object({
  brand_name: z.string().max(120).default(""),
  tagline: z.string().max(200).default(""),
  description: z.string().max(2000).default(""),
  industry: z.string().max(120).default(""),
  audience: z.string().max(1000).default(""),
  voice: z.string().max(40).default("professional"),
  tone: z.string().max(40).default("professional"),
  value_props: z.string().max(2000).default(""),
  keywords: z.string().max(600).default(""),
  hashtags: z.string().max(600).default(""),
  banned_words: z.string().max(600).default(""),
  default_cta: z.string().max(300).default(""),
  website: z.string().max(300).default(""),
  handles: z.record(z.string().max(120)).default({}),
  emoji_use: z.string().max(20).default("light"),
  language: z.string().max(60).default("English"),
});

/** Create or update the account's brand kit. */
export const saveBrandProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => brandSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"content");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.partnerId) return { ok: false, error: "No account is linked to your profile yet." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("brand_profiles")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .upsert({ ...data, partner_id: scope.partnerId } as any, { onConflict: "partner_id" });
    return { ok: !error, error: error?.message ?? null };
  });

const briefSchema = z.object({
  platform: z.string().min(1).max(30),
  post_format: z.string().min(1).max(30),
  objective: z.string().min(1).max(30),
  topic: z.string().min(5).max(300),
  key_message: z.string().min(15).max(2000),
  audience: z.string().min(5).max(600),
  proof: z.string().min(8).max(2000),
  cta: z.string().min(3).max(300),
  link: z.string().max(300).default(""),
  tone: z.string().max(40).default(""),
  emoji_use: z.string().max(20).default(""),
  language: z.string().max(60).default(""),
  hashtags: z.string().max(300).default(""),
  avoid: z.string().max(600).default(""),
  notes: z.string().max(1000).default(""),
  scheduled_for: z.string().max(20).default(""),
});

/** Reads (and lazily creates) the credit row for an account. */
async function loadCredits(partnerId: string): Promise<CreditState> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("content_credits")
    .select("*")
    .eq("partner_id", partnerId)
    .maybeSingle();
  if (data) return data as unknown as CreditState;
  await supabaseAdmin
    .from("content_credits")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .insert({ partner_id: partnerId } as any);
  return { ...zeroCredits };
}

/** Spend one generation: free allowance first, then paid credits. */
async function spendOne(partnerId: string, credits: CreditState): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const patch =
    credits.free_used < credits.free_allowance
      ? { free_used: credits.free_used + 1 }
      : { credits_balance: Math.max(0, credits.credits_balance - 1) };
  await supabaseAdmin
    .from("content_credits")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .update(patch as any)
    .eq("partner_id", partnerId);
}

/**
 * Generate one social post with the AI agent and save it as a draft.
 * Costs one generation: the first 10 are free, after that credits are spent.
 */
export const generateSocialPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => briefSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"content");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const partnerId = scope.partnerId;
    if (!partnerId) return { ok: false, error: "No account is linked to your profile yet." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: brandRow } = await supabaseAdmin
      .from("brand_profiles")
      .select("*")
      .eq("partner_id", partnerId)
      .maybeSingle();
    const brand = (brandRow as unknown as BrandProfile) ?? null;
    if (!brand) {
      return { ok: false, error: "Set up your brand kit first — the agent writes from it." };
    }
    const missingBrand = brandGaps(brand);
    if (missingBrand.length) {
      return { ok: false, error: `Your brand kit still needs: ${missingBrand.join(", ")}.` };
    }
    const missingBrief = briefGaps(data as unknown as PostBrief);
    if (missingBrief.length) {
      return {
        ok: false,
        error: `This brief is too thin — add: ${missingBrief.map((m) => m.label).join(", ")}.`,
      };
    }

    const credits = await loadCredits(partnerId);
    const left = Math.max(0, credits.free_allowance - credits.free_used) + credits.credits_balance;
    if (left <= 0) {
      return {
        ok: false,
        needCredits: true,
        error: `You've used all ${credits.free_allowance} free posts. Buy a credit pack to keep generating.`,
      };
    }

    const { writeSocialPost } = await import("@/lib/social.server");
    const result = await writeSocialPost(brand, data as unknown as PostBrief);
    if (!result.ok || !result.body) {
      return { ok: false, error: result.error ?? "The AI writer could not produce this post." };
    }

    await spendOne(partnerId, credits);

    const title = data.topic.slice(0, 120);
    const { data: inserted, error } = await supabaseAdmin
      .from("content_items")
      .insert({
        partner_id: partnerId,
        title,
        channel: data.platform,
        format: "social",
        topic: data.topic,
        brief: data.key_message,
        body: result.body,
        status: "review",
        automation_status: "done",
        approved_at: null,
        scheduled_for: data.scheduled_for || null,
        spec: data as unknown as Record<string, string>,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: error.message };

    return {
      ok: true,
      error: null,
      id: (inserted as { id?: string } | null)?.id ?? null,
      body: result.body,
      remaining: left - 1,
    };
  });

/** Rewrite an existing post from its saved brief. Costs one generation. */
export const regenerateSocialPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), tweak: z.string().max(600).default("") }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"content");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: item } = await supabaseAdmin
      .from("content_items")
      .select("id, partner_id, spec")
      .eq("id", data.id)
      .maybeSingle();
    if (!item) return { ok: false, error: "Post not found" };
    const denied = assertPartnerAccess(scope, (item.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };
    const partnerId = item.partner_id as string;

    const { data: brandRow } = await supabaseAdmin
      .from("brand_profiles")
      .select("*")
      .eq("partner_id", partnerId)
      .maybeSingle();
    const brand = (brandRow as unknown as BrandProfile) ?? null;
    if (!brand) return { ok: false, error: "Brand kit missing" };

    const credits = await loadCredits(partnerId);
    const left = Math.max(0, credits.free_allowance - credits.free_used) + credits.credits_balance;
    if (left <= 0) return { ok: false, needCredits: true, error: "No generations left — buy credits." };

    const spec = (item.spec ?? {}) as unknown as PostBrief;
    const brief: PostBrief = {
      ...spec,
      notes: [spec.notes, data.tweak].filter(Boolean).join(" — "),
    };

    const { writeSocialPost } = await import("@/lib/social.server");
    const result = await writeSocialPost(brand, brief);
    if (!result.ok || !result.body) {
      return { ok: false, error: result.error ?? "The AI writer could not rewrite this post." };
    }
    await spendOne(partnerId, credits);
    await supabaseAdmin
      .from("content_items")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({ body: result.body, status: "review", approved_at: null } as any)
      .eq("id", data.id);
    return { ok: true, error: null, body: result.body, remaining: left - 1 };
  });

/** Save edits to a post, optionally approving and scheduling it. */
export const savePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        body: z.string().max(20000).optional(),
        channel: z.string().max(30).optional(),
        approve: z.boolean().default(false),
        scheduled_for: z.string().max(20).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"content");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: item } = await supabaseAdmin
      .from("content_items")
      .select("partner_id, spec")
      .eq("id", data.id)
      .maybeSingle();
    if (!item) return { ok: false, error: "Post not found" };
    const denied = assertPartnerAccess(scope, (item.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };

    const patch: Record<string, unknown> = {};
    if (data.body !== undefined) patch['body'] = data.body;
    if (data.channel) {
      patch['channel'] = data.channel;
      patch['spec'] = {
        ...((item.spec ?? {}) as Record<string, unknown>),
        platform: data.channel,
      };
    }
    if (data.scheduled_for !== null) patch['scheduled_for'] = data.scheduled_for || null;
    if (data.approve) {
      patch['approved_at'] = new Date().toISOString();
      patch['automation_status'] = "approved";
      patch['status'] = "scheduled";
    }
    const { error } = await supabaseAdmin
      .from("content_items")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update(patch as any)
      .eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

export const deletePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"content");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: item } = await supabaseAdmin
      .from("content_items")
      .select("partner_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!item) return { ok: false, error: "Post not found" };
    const denied = assertPartnerAccess(scope, (item.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };
    const { error } = await supabaseAdmin.from("content_items").delete().eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

/** Raise a manual credit purchase request; KnL confirms payment and tops up. */
export const requestCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ pack: z.string().max(30), notes: z.string().max(600).default("") }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"content");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.partnerId) return { ok: false, error: "No account is linked to your profile yet." };
    const pack = packOf(data.pack);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("credit_orders").insert({
      partner_id: scope.partnerId,
      pack: pack.label,
      credits: pack.credits,
      amount: pack.priceGhs,
      currency: "GHS",
      status: "requested",
      notes: data.notes || null,
      requested_by: context.userId,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    return { ok: !error, error: error?.message ?? null };
  });

/* ── Admin ─────────────────────────────────────────────────────── */

export const listCreditOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<(CreditOrder & { partner_name: string })[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("credit_orders")
      .select("*, partners(name)")
      .order("created_at", { ascending: false })
      .limit(100);
    return ((data ?? []) as unknown as (CreditOrder & { partners?: { name?: string } })[]).map(
      (o) => ({ ...o, partner_name: o.partners?.name ?? "—" }),
    );
  });

/** Admin: confirm payment for a credit order and add the credits. */
export const markCreditOrderPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), reference: z.string().max(120).default("") }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("credit_orders")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!order) return { ok: false, error: "Order not found" };
    if ((order.status as string) === "paid") return { ok: false, error: "Already settled" };

    const partnerId = order.partner_id as string;
    const credits = await loadCredits(partnerId);
    await supabaseAdmin
      .from("content_credits")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({ credits_balance: credits.credits_balance + Number(order.credits ?? 0) } as any)
      .eq("partner_id", partnerId);
    const { error } = await supabaseAdmin
      .from("credit_orders")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({ status: "paid", paid_at: new Date().toISOString(), reference: data.reference || null } as any)
      .eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

export { emptyBrand };
