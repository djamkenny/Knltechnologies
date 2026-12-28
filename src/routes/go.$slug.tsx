import { createFileRoute } from "@tanstack/react-router";

/**
 * Branded redirect: /go/{slug}?p=platform&a=account&c=contentId
 *
 * Records the click, builds the network's own sub-id, and 302s to the
 * program destination. Bots are redirected but not counted.
 */
export const Route = createFileRoute("/go/$slug")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { buildSubId, withSubId, looksLikeBot } = await import("@/lib/affiliate.server");
        const { SITE_URL } = await import("@/lib/site");

        const url = new URL(request.url);
        const platform = (url.searchParams.get("p") ?? "direct").slice(0, 40);
        const account = (url.searchParams.get("a") ?? "").slice(0, 60);
        const contentId = url.searchParams.get("c");

        const { data: link } = await supabaseAdmin
          .from("affiliate_links")
          .select("id, partner_id, program_id, slug, destination_override, active, clicks")
          .eq("slug", params.slug.toLowerCase())
          .maybeSingle();

        if (!link || !link.active) {
          return new Response(null, { status: 302, headers: { Location: SITE_URL } });
        }

        const { data: program } = await supabaseAdmin
          .from("affiliate_programs")
          .select("destination_url, network")
          .eq("id", link.program_id)
          .maybeSingle();

        const base = link.destination_override || program?.destination_url || SITE_URL;
        const subid = buildSubId({ slug: link.slug, platform, account, contentId });
        const destination = withSubId(base, program?.network ?? "direct", subid);

        const userAgent = request.headers.get("user-agent");
        const bot = looksLikeBot(userAgent);

        await supabaseAdmin.from("affiliate_clicks").insert({
          link_id: link.id,
          partner_id: link.partner_id,
          platform,
          account_ref: account,
          content_id: contentId && /^[0-9a-f-]{36}$/i.test(contentId) ? contentId : null,
          subid,
          referrer: request.headers.get("referer"),
          country: request.headers.get("cf-ipcountry"),
          user_agent: userAgent?.slice(0, 400) ?? null,
          is_bot: bot,
        });

        if (!bot) {
          await supabaseAdmin
            .from("affiliate_links")
            .update({ clicks: (link.clicks ?? 0) + 1 })
            .eq("id", link.id);
        }

        return new Response(null, {
          status: 302,
          headers: { Location: destination, "Cache-Control": "no-store" },
        });
      },
    },
  },
});
