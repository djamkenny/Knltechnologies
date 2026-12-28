import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { marketingPartner } from "@/lib/marketing.functions";
import type { EngineSettings } from "@/lib/affiliate-engine.server";

export interface QueueRow {
  id: string;
  platform: string;
  account_ref: string;
  format: string;
  body: string;
  tracking_url: string;
  status: string;
  scheduled_at: string;
  posted_at: string | null;
  external_url: string | null;
  error: string | null;
  program_name: string;
}

export interface EngineView {
  settings: EngineSettings;
  queue: QueueRow[];
  programs: { id: string; name: string }[];
  channels: { id: string; platform: string; account_label: string }[];
}

/** Engine settings, queue and the options the console offers. */
export const getAffiliateEngine = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EngineView> => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { loadEngine } = await import("@/lib/affiliate-engine.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [settings, queue, programs, channels] = await Promise.all([
      loadEngine(partnerId),
      supabaseAdmin
        .from("affiliate_queue")
        .select("*")
        .eq("partner_id", partnerId)
        .order("scheduled_at", { ascending: false })
        .limit(60),
      supabaseAdmin.from("affiliate_programs").select("id, name").eq("status", "active").order("name"),
      supabaseAdmin
        .from("social_channels")
        .select("id, platform, account_label")
        .eq("partner_id", partnerId)
        .order("account_label"),
    ]);

    const programRows = (programs.data ?? []) as { id: string; name: string }[];
    return {
      settings,
      programs: programRows,
      channels: (channels.data ?? []) as EngineView["channels"],
      queue: ((queue.data ?? []) as Record<string, unknown>[]).map((row) => ({
        id: row['id'] as string,
        platform: (row['platform'] as string) ?? "",
        account_ref: (row['account_ref'] as string) ?? "",
        format: (row['format'] as string) ?? "",
        body: (row['body'] as string) ?? "",
        tracking_url: (row['tracking_url'] as string) ?? "",
        status: (row['status'] as string) ?? "review",
        scheduled_at: row['scheduled_at'] as string,
        posted_at: (row['posted_at'] as string) ?? null,
        external_url: (row['external_url'] as string) ?? null,
        error: (row['error'] as string) ?? null,
        program_name: programRows.find((p) => p.id === row['program_id'])?.name ?? "—",
      })),
    };
  });

const settingsSchema = z.object({
  enabled: z.boolean(),
  auto_publish: z.boolean(),
  posts_per_run: z.number().int().min(1).max(12),
  frequency_hours: z.number().min(0.5).max(720),
  media_mode: z.enum(["text", "image", "video", "all"]),
  programs: z.array(z.string().uuid()).max(50),
  channels: z.array(z.string().uuid()).max(50),
  formats: z.array(z.string().max(30)).max(20),
  notes: z.string().max(1000).default(""),
});

export const saveAffiliateEngine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => settingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("affiliate_engine").upsert(
      {
        partner_id: partnerId,
        ...data,
        updated_at: new Date().toISOString(),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
      { onConflict: "partner_id" },
    );
    return { ok: !error, error: error?.message ?? null };
  });

/** Plan a round of posts immediately. */
export const runAffiliateNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { runAffiliateCycle } = await import("@/lib/affiliate-engine.server");
    const result = await runAffiliateCycle({ partnerId, ownerId: context.userId });
    return { ok: result.ok, created: result.created, error: result.error, detail: result.detail };
  });

/** Approve, reject or push a queued post out right now. */
export const updateQueueItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        action: z.enum(["approve", "reject", "post_now", "edit"]),
        body: z.string().max(5000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row } = await supabaseAdmin
      .from("affiliate_queue")
      .select("id, partner_id, content_id")
      .eq("id", data.id)
      .eq("partner_id", partnerId)
      .maybeSingle();
    if (!row) return { ok: false, error: "That post is not on this account." };

    if (data.action === "edit" && data.body) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await supabaseAdmin.from("affiliate_queue").update({ body: data.body } as any).eq("id", data.id);
      if (row.content_id)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await supabaseAdmin.from("content_items").update({ body: data.body } as any).eq("id", row.content_id);
      return { ok: true };
    }

    if (data.action === "reject") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await supabaseAdmin.from("affiliate_queue").update({ status: "rejected" } as any).eq("id", data.id);
      return { ok: true };
    }

    const scheduled_at =
      data.action === "post_now" ? new Date(Date.now() - 1000).toISOString() : undefined;
    await supabaseAdmin
      .from("affiliate_queue")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({ status: "scheduled", ...(scheduled_at ? { scheduled_at } : {}) } as any)
      .eq("id", data.id);

    if (data.action === "post_now") {
      const { runDueAffiliatePosts } = await import("@/lib/affiliate-engine.server");
      const outcome = await runDueAffiliatePosts();
      return { ok: outcome.posted > 0, posted: outcome.posted };
    }
    return { ok: true };
  });
