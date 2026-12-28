import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { checkMarketingVideo, startMarketingVideo } from "@/lib/marketing.functions";
import {
  getHomeStyleAutomation,
  resetHomeStyleAutomationCycle,
  retryHomeStyleAutomationItem,
  runHomeStyleAutomationNow,
  saveHomeStyleAutomation,
  skipHomeStyleAutomationItem,
} from "@/lib/home-style-automation.functions";
import {
  defaultHomeStyleAutomation,
  homeStyleCadence,
  homeStyleStyles,
  type HomeStyleAutomationDashboard,
  type HomeStyleAutomationSettings,
} from "@/lib/home-style-automation";
import { socialPlatforms } from "@/lib/social";
import { SheetImportDialog } from "@/components/market/sheet-import";
import { importHomeStyleSheet } from "@/lib/store-sheet.functions";
import { Sheet } from "lucide-react";

export const Route = createFileRoute("/admin/home-style-automation")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Home & Style Automation — KnL Admin" },
    { name: "description", content: "Admin controls and review queue for Home & Style product marketing automation." },
    { property: "og:title", content: "Home & Style Automation — KnL Admin" },
    { property: "og:description", content: "Admin controls and review queue for Home & Style product marketing automation." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: HomeStyleAutomationPage,
});

const micro = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground";

function HomeStyleAutomationPage() {
  const qc = useQueryClient();
  const load = useServerFn(getHomeStyleAutomation);
  const save = useServerFn(saveHomeStyleAutomation);
  const run = useServerFn(runHomeStyleAutomationNow);
  const retry = useServerFn(retryHomeStyleAutomationItem);
  const skip = useServerFn(skipHomeStyleAutomationItem);
  const reset = useServerFn(resetHomeStyleAutomationCycle);
  const startVideo = useServerFn(startMarketingVideo);
  const pollVideo = useServerFn(checkMarketingVideo);
  const { data, isLoading, error } = useQuery<HomeStyleAutomationDashboard>({ queryKey: ["home-style-automation"], queryFn: () => load() });
  const [draft, setDraft] = useState<HomeStyleAutomationSettings | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const settings = draft ?? data?.settings ?? defaultHomeStyleAutomation;
  const refresh = () => { setDraft(null); void qc.invalidateQueries({ queryKey: ["home-style-automation"] }); };

  const saveMutation = useMutation({
    mutationFn: () => save({ data: { enabled: settings.enabled, frequency_hours: settings.frequency_hours, platform: settings.platform, style: settings.style as "promotional" | "lifestyle" | "benefit" | "educational" | "gift", generate_flyer: settings.generate_flyer, notes: settings.notes } }),
    onSuccess: (r) => r.ok ? (toast.success("Automation settings saved"), refresh()) : toast.error(r.error ?? "Could not save"),
  });
  const runMutation = useMutation({
    mutationFn: () => run(),
    onSuccess: (r) => r.ok ? (toast.success(r.detail), refresh()) : toast.error(r.error ?? r.detail),
    onError: (e: Error) => toast.error(e.message),
  });
  const itemMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "retry" | "skip" }) => action === "retry" ? retry({ data: { id } }) : skip({ data: { id } }),
    onSuccess: (r) => r.ok ? refresh() : toast.error(r.error ?? "Could not update item"),
  });
  const resetMutation = useMutation({
    mutationFn: () => reset(),
    onSuccess: (r) => r.ok ? (toast.success("New catalogue cycle created"), refresh()) : toast.error(r.error ?? "Could not reset cycle"),
  });
  const videoMutation = useMutation({
    mutationFn: async ({ contentId, title }: { contentId: string; title: string }) => {
      const started = await startVideo({ data: { id: contentId, headline: title.slice(0, 80), scene: "Show the exact product in a clean premium home setting with subtle professional motion. Keep all product details accurate.", aspect: "9:16", brand: true, reference: "" } });
      if (!started.ok || !started.job_id) throw new Error(started.error ?? "Could not start video");
      for (let i = 0; i < 40; i++) {
        await new Promise((resolve) => setTimeout(resolve, 8_000));
        const result = await pollVideo({ data: { id: contentId, job_id: started.job_id } });
        if (result.status === "completed") return result.url;
        if (result.status === "failed") throw new Error(result.error ?? "Video generation failed");
      }
      throw new Error("The video is still rendering. Return shortly to check it.");
    },
    onSuccess: () => { toast.success("Product video ready"); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (error) return <div className="p-8 text-sm text-destructive">{(error as Error).message}</div>;
  if (isLoading || !data) return <div className="p-8 text-sm text-muted-foreground">Loading Home &amp; Style automation…</div>;
  const set = (patch: Partial<HomeStyleAutomationSettings>) => setDraft({ ...settings, ...patch });

  return (
    <div className="space-y-5 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={micro}>Home &amp; Style automation</p>
          <h1 className="mt-1 text-xl font-semibold">One trusted campaign for every product</h1>
          <p className="mt-1 max-w-3xl text-xs text-muted-foreground">The system moves through the live catalogue one product at a time, using its real photo and verified details. Every result waits for your review.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setSheetOpen(true)}><Sheet className="size-4" />Import from spreadsheet</Button>
          <Link to="/admin/marketing" className="border border-border px-3 py-2 text-xs text-foreground">Open marketing review</Link>
        </div>
      </header>

      {settings.paused_reason && <div className="border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"><strong>Automation paused:</strong> {settings.paused_reason}</div>}

      <section className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {[
          ["Eligible", data.counts.eligible], ["Waiting", data.counts.waiting], ["Ready to review", data.counts.review],
          ["Failed", data.counts.failed], ["Skipped", data.counts.skipped],
        ].map(([name, value]) => <div key={String(name)} className="panel p-3"><p className={micro}>{name}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p></div>)}
      </section>

      <section className="panel space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className={micro}>Control desk</p><h2 className="text-sm font-semibold">Generation rules</h2></div>
          <label className="flex items-center gap-2 border border-border px-3 py-2 text-xs"><input type="checkbox" checked={settings.enabled} onChange={(e) => set({ enabled: e.target.checked })} /> Automation on</label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1"><span className={micro}>How often</span><select className="h-9 w-full border border-border bg-background px-2 text-xs" value={settings.frequency_hours} onChange={(e) => set({ frequency_hours: Number(e.target.value) })}>{homeStyleCadence.map((c) => <option key={c.hours} value={c.hours}>{c.label}</option>)}</select></label>
          <label className="space-y-1"><span className={micro}>Writing style</span><select className="h-9 w-full border border-border bg-background px-2 text-xs" value={settings.style} onChange={(e) => set({ style: e.target.value })}>{homeStyleStyles.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
          <label className="space-y-1"><span className={micro}>Written for</span><select className="h-9 w-full border border-border bg-background px-2 text-xs" value={settings.platform} onChange={(e) => set({ platform: e.target.value })}>{socialPlatforms.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          <label className="flex items-center gap-2 border border-border px-3 py-2 text-xs"><input type="checkbox" checked={settings.generate_flyer} onChange={(e) => set({ generate_flyer: e.target.checked })} /> Create flyer from product photo</label>
        </div>
        <label className="space-y-1"><span className={micro}>Standing instructions</span><Textarea rows={3} value={settings.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Words to use, offer details, audience or campaign direction…" /></label>
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <Button size="sm" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>{saveMutation.isPending ? "Saving…" : "Save controls"}</Button>
          <Button size="sm" variant="outline" disabled={runMutation.isPending || data.counts.waiting === 0} onClick={() => runMutation.mutate()}>{runMutation.isPending ? "Creating text & flyer…" : "Generate next product now"}</Button>
          <Button size="sm" variant="outline" disabled={resetMutation.isPending} onClick={() => resetMutation.mutate()}>Reset catalogue cycle</Button>
          <span className="text-[11px] text-muted-foreground">Videos never run automatically. Start them product by product below.</span>
        </div>
        <p className="text-[11px] text-muted-foreground">Cycle {settings.cycle} · {settings.runs} completed runs · Last run {settings.last_run_at ? new Date(settings.last_run_at).toLocaleString() : "never"} · {settings.last_status ?? "Waiting"}</p>
      </section>

      {data.next && <section className="border border-primary/40 bg-tier1-soft p-4"><p className={micro}>Next product</p><div className="mt-2 flex items-center gap-3">{data.next.product_image && <img src={data.next.product_image} alt="" className="size-16 object-cover" />}<div><h2 className="text-sm font-semibold">{data.next.product_name}</h2><p className="text-xs text-muted-foreground">{data.next.product_currency} {data.next.product_price.toFixed(2)}</p></div></div></section>}

      <section className="panel p-4">
        <div><p className={micro}>Product queue</p><h2 className="text-sm font-semibold">Catalogue coverage and review history</h2></div>
        <div className="mt-3 space-y-2">
          {data.items.map((item) => (
            <article key={item.id} className="grid gap-3 border border-border p-3 md:grid-cols-[64px_minmax(0,1fr)_auto] md:items-center">
              {item.product_image ? <img src={item.product_image} alt="" className="size-16 object-cover" /> : <div className="size-16 bg-muted" />}
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-sm font-medium">{item.product_name}</h3><span className={`border px-2 py-0.5 text-[10px] uppercase ${item.status === "review" ? "border-tier1 text-tier1" : item.status === "failed" ? "border-destructive text-destructive" : "border-border text-muted-foreground"}`}>{item.status}</span></div><p className="mt-1 text-[11px] text-muted-foreground">{item.product_currency} {item.product_price.toFixed(2)} · Attempt {item.attempt_count}{item.flyer_url ? " · Flyer ready" : ""}{item.video_url ? " · Video ready" : ""}</p>{item.draft_body && <p className="mt-1 line-clamp-2 text-xs text-foreground/80">{item.draft_body}</p>}{item.last_error && <p className="mt-1 text-[11px] text-destructive">{item.last_error}</p>}</div>
              <div className="flex flex-wrap gap-1 md:justify-end">
                {item.status === "review" && item.content_id && <><Link to="/admin/marketing" className="border border-border px-2 py-1.5 text-[11px]">Review post</Link><Button size="sm" variant="outline" disabled={videoMutation.isPending} onClick={() => videoMutation.mutate({ contentId: item.content_id as string, title: item.product_name })}>{videoMutation.isPending ? "Filming…" : item.video_url ? "Make new video" : "Generate video"}</Button></>}
                {item.status === "failed" && <Button size="sm" variant="outline" onClick={() => itemMutation.mutate({ id: item.id, action: "retry" })}>Retry</Button>}
                {item.status === "waiting" && <Button size="sm" variant="ghost" onClick={() => itemMutation.mutate({ id: item.id, action: "skip" })}>Skip</Button>}
                {item.status === "skipped" && <Button size="sm" variant="outline" onClick={() => itemMutation.mutate({ id: item.id, action: "retry" })}>Return to queue</Button>}
              </div>
            </article>
          ))}
          {data.items.length === 0 && <p className="py-8 text-center text-xs text-muted-foreground">No active Home &amp; Style products are available.</p>}
        </div>
      </section>

      <SheetImportDialog
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        importFn={importHomeStyleSheet}
        onImported={refresh}
        heading="Import products from a spreadsheet"
        description="Fetch products from a Google Sheet into the Home & Style catalogue. New products join the automation queue automatically; matching names are updated."
      />
    </div>
  );
}