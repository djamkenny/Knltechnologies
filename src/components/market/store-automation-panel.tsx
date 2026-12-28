import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ImageField } from "@/components/market/image-field";
import { repostStoreAutomationOutput, runStoreAutomationNow, saveStoreAutomation } from "@/lib/store-automation.functions";
import { automationCadence, automationKinds, type StoreAutomation, type StoreAutomationView } from "@/lib/store-automation";

const micro = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground";

/** Per-store controls for automatic text, image and video generation. */
export function StoreAutomationPanel({ view, isAdmin = false, queryKey }: { view: StoreAutomationView; isAdmin?: boolean; queryKey: unknown[] }) {
  const qc = useQueryClient();
  const save = useServerFn(saveStoreAutomation);
  const run = useServerFn(runStoreAutomationNow);
  const [s, setS] = useState<StoreAutomation>(view.settings);
  useEffect(() => setS(view.settings), [view.settings]);
  const set = (patch: Partial<StoreAutomation>) => setS((p) => ({ ...p, ...patch }));
  const refresh = () => void qc.invalidateQueries({ queryKey });

  const saving = useMutation({
    mutationFn: () => save({ data: {
      storefront_id: s.storefront_id,
      text_enabled: s.text_enabled, image_enabled: s.image_enabled, video_enabled: s.video_enabled,
      text_limit: s.text_limit, image_limit: s.image_limit, video_limit: s.video_limit,
      text_hours: s.text_hours, image_hours: s.image_hours, video_hours: s.video_hours,
      auto_post: !!s.auto_post, post_channel_ids: s.post_channel_ids ?? [],
      style: s.style, colors: s.colors, notes: s.notes, ref_start: s.ref_start, ref_middle: s.ref_middle, ref_end: s.ref_end,
      image_brief_enabled: s.image_brief_enabled,
      image_scene_enabled: s.image_scene_enabled, image_people_enabled: s.image_people_enabled,
      image_headline_enabled: s.image_headline_enabled, image_offer_enabled: s.image_offer_enabled,
      image_cta_enabled: s.image_cta_enabled, image_custom_prompt_enabled: s.image_custom_prompt_enabled,
      image_scene: s.image_scene, image_people: s.image_people,
      image_headline: s.image_headline, image_offer: s.image_offer, image_cta: s.image_cta,
      image_custom_prompt: s.image_custom_prompt,
      ...(isAdmin ? { text_cap: s.text_cap, image_cap: s.image_cap, video_cap: s.video_cap, admin_paused: s.admin_paused } : {}),
    } }),
    onSuccess: (r) => (r.ok ? (toast.success("Content automation saved"), refresh()) : toast.error(r.error ?? "Could not save")),
    onError: (e: Error) => toast.error(e.message),
  });
  const running = useMutation({
    mutationFn: (kind: "text" | "image" | "video") => run({ data: { storefront_id: s.storefront_id, kind } }),
    onSuccess: (r) => { (r.ok ? toast.success : toast.error)(r.detail); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const repost = useServerFn(repostStoreAutomationOutput);
  const reposting = useMutation({
    mutationFn: (outputId: string) => repost({ data: { output_id: outputId, storefront_id: s.storefront_id } }),
    onSuccess: (r) => { (r.ok ? toast.success : toast.error)(r.detail); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      {s.admin_paused && !isAdmin && (
        <div className="border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">Content automation for this store is paused by KnL.</div>
      )}
      {isAdmin && (
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={s.admin_paused} onChange={(e) => set({ admin_paused: e.target.checked })} /> Pause everything for this store</label>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        {automationKinds.map(({ id, label, unit }) => {
          const cap = s[`${id}_cap`];
          const limit = Math.min(s[`${id}_limit`], cap);
          const used = s[`${id}_used`];
          return (
            <div key={id} className="space-y-3 border border-border p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{label}</span>
                <label className="flex items-center gap-1.5 text-[11px]">
                  <input type="checkbox" checked={s[`${id}_enabled`]} disabled={cap === 0} onChange={(e) => set({ [`${id}_enabled`]: e.target.checked } as Partial<StoreAutomation>)} /> On
                </label>
              </div>
              <div>
                <div className="flex justify-between text-[11px] tabular-nums text-muted-foreground"><span>This month</span><span>{used} / {limit}</span></div>
                <div className="mt-1 h-1 bg-muted"><div className="h-1 bg-primary" style={{ width: `${limit ? Math.min(100, (used / limit) * 100) : 0}%` }} /></div>
              </div>
              <label className="block space-y-1"><span className={micro}>Monthly limit ({unit}, max {cap})</span>
                <Input type="number" min={0} max={cap} value={s[`${id}_limit`]} onChange={(e) => set({ [`${id}_limit`]: Math.max(0, Math.min(cap, Number(e.target.value) || 0)) } as Partial<StoreAutomation>)} />
              </label>
              <label className="block space-y-1"><span className={micro}>How often</span>
                <select className="h-9 w-full border border-border bg-background px-2 text-xs" value={s[`${id}_hours`]} onChange={(e) => set({ [`${id}_hours`]: Number(e.target.value) } as Partial<StoreAutomation>)}>
                  {automationCadence.map((c) => <option key={c.hours} value={c.hours}>{c.label}</option>)}
                </select>
              </label>
              {isAdmin && (
                <label className="block space-y-1"><span className={micro}>Admin cap per month</span>
                  <Input type="number" min={0} value={cap} onChange={(e) => set({ [`${id}_cap`]: Math.max(0, Number(e.target.value) || 0) } as Partial<StoreAutomation>)} />
                </label>
              )}
              {cap === 0 && <p className="text-[11px] text-muted-foreground">Not included for this store yet.</p>}
              <Button size="sm" variant="outline" className="w-full" disabled={running.isPending || cap === 0 || used >= limit} onClick={() => running.mutate(id)}>
                {running.isPending && running.variables === id ? "Making…" : `Make one now`}
              </Button>
            </div>
          );
        })}
      </div>

      <div className="space-y-3 border border-border p-3">
        <p className={micro}>Store branding for generated content</p>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1"><span className={micro}>Style &amp; mood</span><Input value={s.style} onChange={(e) => set({ style: e.target.value })} placeholder="bright, clean, friendly" /></label>
          <label className="space-y-1"><span className={micro}>Brand colours</span><Input value={s.colors} onChange={(e) => set({ colors: e.target.value })} placeholder="#FFD400 yellow, black, white" /></label>
        </div>
        <label className="block space-y-1"><span className={micro}>Extra instructions</span><Textarea rows={2} value={s.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Offers, words to use, audience…" /></label>
        <div className="grid gap-3 md:grid-cols-3">
          <ImageField label="Start reference" value={s.ref_start} onChange={(v) => set({ ref_start: v })} />
          <ImageField label="Middle reference" value={s.ref_middle} onChange={(v) => set({ ref_middle: v })} />
          <ImageField label="End reference" value={s.ref_end} onChange={(v) => set({ ref_end: v })} />
        </div>
      </div>

      <div className="space-y-3 border border-border p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
          <p className={micro}>Generated image brief</p>
          <p className="mt-1 text-[11px] text-muted-foreground">Switch this off to use the original premium product design.</p>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" checked={s.image_brief_enabled} onChange={(e) => set({ image_brief_enabled: e.target.checked })} /> Use custom image brief</label>
        </div>
        <div className={!s.image_brief_enabled ? "pointer-events-none opacity-45" : "space-y-3"}>
        <label className="block space-y-1"><span className="flex items-center gap-2"><input type="checkbox" checked={s.image_scene_enabled} onChange={(e) => set({ image_scene_enabled: e.target.checked })} /><span className={micro}>Include scene &amp; setting</span></span><Textarea disabled={!s.image_scene_enabled} rows={2} value={s.image_scene} onChange={(e) => set({ image_scene: e.target.value })} placeholder="Bright pharmacy shelf, clean counter, soft daylight, no checkout or customer-order scene" /></label>
        <label className="block space-y-1"><span className="flex items-center gap-2"><input type="checkbox" checked={s.image_people_enabled} onChange={(e) => set({ image_people_enabled: e.target.checked })} /><span className={micro}>Include people</span></span>
          <select disabled={!s.image_people_enabled} className="h-9 w-full border border-border bg-background px-2 text-xs disabled:opacity-50" value={s.image_people} onChange={(e) => set({ image_people: e.target.value })}>
            <option value="product_only">No people — product only</option>
            <option value="model_holding">Person holding the product</option>
            <option value="model_using">Person naturally using the product</option>
            <option value="staff">Store staff with the product</option>
            <option value="custom">Follow my custom prompt</option>
          </select>
        </label>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1"><span className="flex items-center gap-2"><input type="checkbox" checked={s.image_headline_enabled} onChange={(e) => set({ image_headline_enabled: e.target.checked })} /><span className={micro}>Include headline</span></span><Input disabled={!s.image_headline_enabled} value={s.image_headline} onChange={(e) => set({ image_headline: e.target.value })} placeholder="Optional" maxLength={120} /></label>
          <label className="space-y-1"><span className="flex items-center gap-2"><input type="checkbox" checked={s.image_offer_enabled} onChange={(e) => set({ image_offer_enabled: e.target.checked })} /><span className={micro}>Include offer or price</span></span><Input disabled={!s.image_offer_enabled} value={s.image_offer} onChange={(e) => set({ image_offer: e.target.value })} placeholder="Optional" maxLength={160} /></label>
          <label className="space-y-1"><span className="flex items-center gap-2"><input type="checkbox" checked={s.image_cta_enabled} onChange={(e) => set({ image_cta_enabled: e.target.checked })} /><span className={micro}>Include call to action</span></span><Input disabled={!s.image_cta_enabled} value={s.image_cta} onChange={(e) => set({ image_cta: e.target.value })} placeholder="Optional" maxLength={80} /></label>
        </div>
        <label className="block space-y-1"><span className="flex items-center gap-2"><input type="checkbox" checked={s.image_custom_prompt_enabled} onChange={(e) => set({ image_custom_prompt_enabled: e.target.checked })} /><span className={micro}>Include custom image prompt</span></span><Textarea disabled={!s.image_custom_prompt_enabled} rows={4} value={s.image_custom_prompt} onChange={(e) => set({ image_custom_prompt: e.target.value })} placeholder="Describe composition, camera angle, materials, lighting, mood, props and anything to avoid…" maxLength={2000} /></label>
        </div>
      </div>

      <div className="space-y-3 border border-border p-3">
        <p className={micro}>Post automatically to social media</p>
        {view.channels.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">No social pages are connected to this store's account yet. Connect them on the Content page, then tick them here.</p>
        ) : (
          <>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!s.auto_post} onChange={(e) => set({ auto_post: e.target.checked })} /> Post every new item automatically to the pages ticked below</label>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {view.channels.map((c) => {
                const on = (s.post_channel_ids ?? []).includes(c.id);
                return (
                  <label key={c.id} className="flex items-center gap-2 border border-border px-2 py-1.5 text-xs">
                    <input type="checkbox" checked={on} onChange={(e) => set({ post_channel_ids: e.target.checked ? [...(s.post_channel_ids ?? []), c.id] : (s.post_channel_ids ?? []).filter((x) => x !== c.id) })} />
                    <span className="font-medium">{c.account_label}</span><span className="uppercase text-[10px] text-muted-foreground">{c.platform}</span>
                    {c.status === "disabled" && <span className="text-[10px] text-muted-foreground">paused</span>}
                  </label>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">Text posts are sent with the product photo. TikTok only accepts videos.</p>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={() => saving.mutate()} disabled={saving.isPending}>{saving.isPending ? "Saving…" : "Save automation"}</Button>
        {s.last_status && <span className="text-[11px] text-muted-foreground">{s.last_status}</span>}
        {s.last_error && <span className="text-[11px] text-destructive">{s.last_error}</span>}
      </div>

      {view.outputs.length > 0 && (
        <div className="space-y-2">
          <p className={micro}>Recent content</p>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {view.outputs.map((o) => (
              <article key={o.id} className="min-w-0 space-y-1 overflow-hidden border border-border p-2 text-xs">
                <div className="flex justify-between"><span className="uppercase text-[10px] tracking-wider">{o.kind} · {o.status}</span><span className="text-[10px] text-muted-foreground">{new Date(o.created_at).toLocaleDateString()}</span></div>
                <p className="font-medium">{o.listing_title}</p>
                {o.media_url && o.kind === "video" && <video src={o.media_url} controls className="w-full" />}
                {o.media_url && o.kind !== "video" && <img src={o.media_url} alt="" className="aspect-square w-full object-cover" />}
                {o.body && <p className="line-clamp-4 whitespace-pre-wrap text-muted-foreground">{o.body}</p>}
                <div className="flex items-center gap-3">
                  {o.body && <button type="button" className="text-[11px] underline" onClick={() => { void navigator.clipboard.writeText(o.body ?? ""); toast.success("Copied"); }}>Copy text</button>}
                  {(o.status === "ready" || o.status === "posted") && (
                    <button type="button" className="text-[11px] underline disabled:opacity-50" disabled={reposting.isPending} onClick={() => reposting.mutate(o.id)}>
                      {reposting.isPending && reposting.variables === o.id ? "Posting…" : "Repost to ticked pages"}
                    </button>
                  )}
                </div>
                {o.error && <p className="text-destructive">{o.error}</p>}
                {o.post_result && <p className="break-words text-[11px] text-muted-foreground">{o.post_result}</p>}
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
