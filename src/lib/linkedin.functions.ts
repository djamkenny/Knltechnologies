import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveCallerScope } from "@/lib/account-scope.server";

export interface LinkedInStatus {
  configured: boolean;
  member: { urn: string; name: string; picture: string | null } | null;
  error: string | null;
}

/** Is the workspace LinkedIn connection live, and whose account is it? */
export const getLinkedInStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LinkedInStatus> => {
    // The KnL-managed LinkedIn connection is KnL's own account: never offer it to client logins.
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.isAdmin) return { configured: false, member: null, error: null };
    const { isLinkedInGatewayConfigured, fetchGatewayMember } = await import(
      "@/lib/linkedin-gateway.server"
    );
    if (!isLinkedInGatewayConfigured())
      return { configured: false, member: null, error: null };
    try {
      const member = await fetchGatewayMember();
      return { configured: true, member, error: null };
    } catch (err) {
      return { configured: true, member: null, error: (err as Error).message };
    }
  });

const connectSchema = z.object({
  /** Blank = post as the connected member; otherwise a company page URN or id. */
  organization: z.string().trim().max(120).default(""),
  label: z.string().trim().max(120).default(""),
});

/** Register a LinkedIn destination that publishes through the KnL connection. */
export const connectLinkedInChannel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => connectSchema.parse(input))
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.isAdmin) return { ok: false, error: "Connect your own LinkedIn with \"Authorize an account\" below." };
    if (!scope.partnerId) return { ok: false, error: "No account is linked to your profile yet." };

    const { isLinkedInGatewayConfigured, fetchGatewayMember } = await import(
      "@/lib/linkedin-gateway.server"
    );
    if (!isLinkedInGatewayConfigured())
      return { ok: false, error: "LinkedIn is not connected for this workspace yet." };

    let targetRef = "";
    let label = data.label.trim();
    const org = data.organization.trim();
    if (org) {
      targetRef = org.startsWith("urn:li:organization:")
        ? org
        : `urn:li:organization:${org.replace(/\D/g, "")}`;
      if (!/^urn:li:organization:\d+$/.test(targetRef))
        return {
          ok: false,
          error: "Enter the company page's numeric ID, or its full urn:li:organization:… value.",
        };
      label = label || "LinkedIn company page";
    } else {
      try {
        const member = await fetchGatewayMember();
        targetRef = member.urn;
        label = label || member.name;
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("social_channels")
      .select("id")
      .eq("partner_id", scope.partnerId)
      .eq("platform", "linkedin")
      .eq("target_ref", targetRef)
      .maybeSingle();

    const row = {
      partner_id: scope.partnerId,
      platform: "linkedin",
      account_label: label,
      target_ref: targetRef,
      publish_mode: "engine",
      status: "connected",
      connected_via: "lovable",
      last_error: null,
      created_by: context.userId,
    };

    if (existing?.id) {
      const { error } = await supabaseAdmin
        .from("social_channels")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .update(row as any)
        .eq("id", existing.id as string);
      return { ok: !error, error: error?.message ?? null, id: existing.id as string };
    }

    const { data: inserted, error } = await supabaseAdmin
      .from("social_channels")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .insert(row as any)
      .select("id")
      .maybeSingle();
    return {
      ok: !error,
      error: error?.message ?? null,
      id: (inserted as { id?: string } | null)?.id ?? null,
    };
  });

/** Send a short test post so the account can verify the connection works. */
export const sendLinkedInTestPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        text: z.string().trim().min(3).max(2900),
        /** Blank = post as the connected member; otherwise the company page id/URN. */
        organization: z.string().trim().max(120).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.isAdmin)
      return { ok: false, detail: "Only KnL administrators can publish through the workspace LinkedIn account." };

    const { publishViaGateway, fetchGatewayMember } = await import(
      "@/lib/linkedin-gateway.server"
    );

    let author = "";
    const org = data.organization.trim();
    if (org) {
      author = org.startsWith("urn:li:organization:")
        ? org
        : `urn:li:organization:${org.replace(/\D/g, "")}`;
      if (!/^urn:li:organization:\d+$/.test(author))
        return {
          ok: false,
          detail:
            "Enter the company page's numeric ID, or its full urn:li:organization:… value.",
          url: null,
        };
    } else {
      try {
        author = (await fetchGatewayMember()).urn;
      } catch (err) {
        return { ok: false, detail: (err as Error).message, url: null };
      }
    }

    const result = await publishViaGateway(author, { message: data.text });
    return { ok: result.ok, detail: result.detail, url: result.url };
  });

