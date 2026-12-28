import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface BioPageData {
  title: string;
  intro: string;
  handle: string;
  platform: string;
  links: { slug: string; label: string; blurb: string; disclosure: string }[];
}

/** Public "link in bio" page data — read with the publishable key, no session. */
export const getBioPage = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z.object({ handle: z.string().trim().min(1).max(40) }).parse(input),
  )
  .handler(async ({ data }): Promise<BioPageData | null> => {
    const { createClient } = await import("@supabase/supabase-js");
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const client = createClient(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input: any, init: any) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });

    const { data: page } = await client
      .from("affiliate_bio_pages")
      .select("handle, title, intro, platform, published")
      .eq("handle", data.handle.toLowerCase())
      .eq("published", true)
      .maybeSingle();
    if (!page) return null;

    const { data: links } = await client
      .from("affiliate_links")
      .select("slug, label, blurb, show_on_bio, active, sort, program_id")
      .eq("active", true)
      .eq("show_on_bio", true)
      .order("sort");

    const { data: programs } = await client
      .from("affiliate_programs")
      .select("id, disclosure, status");

    return {
      handle: page.handle,
      title: page.title,
      intro: page.intro ?? "",
      platform: page.platform ?? "",
      links: (links ?? [])
        .filter((l: any) => programs?.find((p: any) => p.id === l.program_id)?.status !== "paused")
        .map((l: any) => ({
          slug: l.slug,
          label: l.label,
          blurb: l.blurb ?? "",
          disclosure: programs?.find((p: any) => p.id === l.program_id)?.disclosure ?? "",
        })),
    };
  });
