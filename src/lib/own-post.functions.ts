import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Post the user's own uploaded photo/video + caption to their own connected pages. */
export const postOwnContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      scope: z.enum(["admin", "business"]),
      caption: z.string().trim().min(1).max(5000),
      media_url: z.string().max(600).default(""),
      media_kind: z.enum(["image", "video", "none"]).default("none"),
      link: z.string().max(500).default(""),
      channel_ids: z.array(z.string().uuid()).max(20).default([]),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    let partnerId: string;
    let ownerId = context.userId;
    if (data.scope === "admin") {
      const { marketingPartner, marketingOwnerId } = await import("@/lib/marketing.functions");
      partnerId = await marketingPartner(context.supabase, context.userId);
      ownerId = (await marketingOwnerId()) ?? context.userId;
    } else {
      const { assertUserModule } = await import("./business-modules.server");
      await assertUserModule(context.supabase as never, context.userId, "social");
      const { resolveCallerScope } = await import("@/lib/account-scope.server");
      const scope = await resolveCallerScope(context.supabase, context.userId);
      if (!scope.partnerId) throw new Error("No business is linked to your account yet.");
      partnerId = scope.partnerId;
    }
    const { publicMediaUrl } = await import("@/lib/media-origin");
    const url = publicMediaUrl(data.media_url, process.env["PUBLIC_APP_URL"]) ?? "";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("content_items").insert({
      partner_id: partnerId,
      title: data.caption.slice(0, 80),
      channel: "facebook",
      format: data.scope === "admin" ? "marketing" : "own_upload",
      topic: "Own upload",
      brief: "",
      body: data.caption,
      status: "review",
      automation_status: "done",
      spec: {
        own_upload: "1",
        link: data.link,
        ...(url && data.media_kind === "image" ? { image_url: url } : {}),
        ...(url && data.media_kind === "video" ? { video_url: url } : {}),
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any).select("id").maybeSingle();
    if (error || !row) return { ok: false, sent: 0, error: error?.message ?? "Could not save the post", results: [] };
    const id = (row as { id: string }).id;

    const { chargeCredits, refundCredits } = await import("@/lib/credits.server");
    const charged = data.scope === "business";
    if (charged) {
      const short = await chargeCredits(partnerId, "post", id);
      if (short) return { ok: false, sent: 0, error: short, results: [] };
    }
    const { dispatchPost } = await import("@/lib/marketing-dispatch.server");
    const media = data.media_kind === "none" ? "text" : data.media_kind;
    const r = await dispatchPost({ partnerId, contentId: id, ownerId, media, channelIds: data.channel_ids });
    if (charged && !r.sent) await refundCredits(partnerId, "post", id);
    if (r.sent) await supabaseAdmin.from("content_items").update({ status: "posted" } as never).eq("id", id);
    return { ok: r.ok, sent: r.sent, error: r.error ?? null, results: r.results };
  });
