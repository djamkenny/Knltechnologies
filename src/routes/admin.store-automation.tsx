import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listStoreAutomations } from "@/lib/store-automation.functions";
import { StoreAutomationPanel } from "@/components/market/store-automation-panel";

export const Route = createFileRoute("/admin/store-automation")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Store Content Automation — KnL Admin" },
    { name: "description", content: "Control automatic text, image and video generation for every store." },
    { property: "og:title", content: "Store Content Automation — KnL Admin" },
    { property: "og:description", content: "Control automatic text, image and video generation for every store." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: Page,
});

const micro = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground";

function Page() {
  const list = useServerFn(listStoreAutomations);
  const { data, isLoading, error } = useQuery({ queryKey: ["store-automations"], queryFn: () => list() });
  const [open, setOpen] = useState<string | null>(null);

  if (error) return <div className="p-8 text-sm text-destructive">{(error as Error).message}</div>;
  if (isLoading || !data) return <div className="p-8 text-sm text-muted-foreground">Loading stores…</div>;

  return (
    <div className="space-y-5 p-4 md:p-6">
      <header>
        <p className={micro}>Store content automation</p>
        <h1 className="mt-1 text-xl font-semibold">Text, images and videos for every store</h1>
        <p className="mt-1 max-w-3xl text-xs text-muted-foreground">Each store owner switches their own text, image and video generation on or off and picks a limit and schedule. Your monthly caps are the ceiling they can never go above. Videos stay off until you give a store a video cap.</p>
      </header>
      <div className="space-y-2">
        {data.map((v) => {
          const s = v.settings;
          const on = [s.text_enabled && "Text", s.image_enabled && "Images", s.video_enabled && "Videos"].filter(Boolean).join(" · ") || "Off";
          return (
            <section key={v.store.id} className="panel">
              <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left" onClick={() => setOpen(open === v.store.id ? null : v.store.id)}>
                <div><p className="text-sm font-semibold">{v.store.display_name}</p><p className="text-[11px] text-muted-foreground">@{v.store.handle}</p></div>
                <div className="flex gap-4 text-[11px] tabular-nums text-muted-foreground">
                  <span>{s.admin_paused ? "PAUSED" : on}</span>
                  <span>T {s.text_used}/{s.text_cap}</span><span>I {s.image_used}/{s.image_cap}</span><span>V {s.video_used}/{s.video_cap}</span>
                </div>
              </button>
              {open === v.store.id && <div className="border-t border-border p-3"><StoreAutomationPanel view={v} isAdmin queryKey={["store-automations"]} /></div>}
            </section>
          );
        })}
        {data.length === 0 && <p className="py-8 text-center text-xs text-muted-foreground">No stores yet.</p>}
      </div>
    </div>
  );
}
