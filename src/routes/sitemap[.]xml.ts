import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { SITE_URL } from "@/lib/site";

interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const entries: SitemapEntry[] = [
          { path: "/", changefreq: "daily", priority: "1.0" },
          { path: "/knl", changefreq: "weekly", priority: "0.8" },
          { path: "/business-os", changefreq: "weekly", priority: "0.8" },
          { path: "/reels", changefreq: "daily", priority: "0.7" },
          { path: "/supermarket", changefreq: "daily", priority: "0.9" },
          { path: "/waitlist", changefreq: "monthly", priority: "0.5" },
          { path: "/privacy", changefreq: "yearly", priority: "0.3" },
          { path: "/terms", changefreq: "yearly", priority: "0.3" },
          { path: "/data-deletion", changefreq: "yearly", priority: "0.3" },
        ];

        try {
          const { createClient } = await import("@supabase/supabase-js");
          const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
          const supabase = createClient(process.env["SUPABASE_URL"]!, key, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: {
              fetch: (input, init) => {
                const headers = new Headers(init?.headers);
                if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
                  headers.delete("Authorization");
                headers.set("apikey", key);
                return fetch(input, { ...init, headers });
              },
            },
          });

          const pageSize = 1000;
          const storeHandles = new Map<string, string>();
          for (let offset = 0; ; offset += pageSize) {
            const { data, error } = await supabase
              .from("storefronts")
              .select("id, handle, updated_at")
              .eq("published", true)
              .order("handle")
              .range(offset, offset + pageSize - 1);
            if (error) throw error;
            const rows = data ?? [];
            rows.forEach((row) => storeHandles.set(row.id, row.handle));
            entries.push(
              ...rows.map((row) => ({
                path: `/market/${encodeURIComponent(row.handle)}`,
                lastmod: row.updated_at,
                changefreq: "weekly" as const,
                priority: "0.7",
              })),
            );
            if (rows.length < pageSize) break;
          }

          for (let offset = 0; ; offset += pageSize) {
            const { data, error } = await supabase
              .from("store_services")
              .select("id, store_id, updated_at")
              .eq("active", true)
              .order("id")
              .range(offset, offset + pageSize - 1);
            if (error) throw error;
            const rows = data ?? [];
            entries.push(
              ...rows.flatMap((row) => {
                const handle = storeHandles.get(row.store_id);
                return handle
                  ? [{
                      path: `/market/${encodeURIComponent(handle)}/listing/${encodeURIComponent(row.id)}`,
                      lastmod: row.updated_at,
                      changefreq: "weekly" as const,
                      priority: "0.8",
                    }]
                  : [];
              }),
            );
            if (rows.length < pageSize) break;
          }
        } catch (error) {
          console.error("sitemap storefront query failed", error);
          return new Response("Sitemap temporarily unavailable", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "300" },
          });
        }

        const urls = entries.map((e) =>
          [
            `  <url>`,
            `    <loc>${SITE_URL}${e.path}</loc>`,
            e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
