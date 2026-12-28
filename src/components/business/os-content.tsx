import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { createOsCharacter, deleteOsContent, generateOsContent, getOsContent, refreshOsVideos, updateOsContent, type OsContentItem } from "@/lib/os-content.functions";
import { cn } from "@/lib/utils";
import { submitReel } from "@/lib/reels.functions";
import { videoTemplates } from "@/lib/video-templates";
import { businessImagery } from "@/lib/business-imagery";
import { BookmarkPlus, CalendarDays, Plus, Trash2, Clapperboard, FileText, Image as ImageIcon, Lightbulb, Palette, Pencil, Play, Sparkles, Video, Zap, type LucideIcon } from "lucide-react";

type Kind = "video" | "image" | "text";
const kinds: { k: Kind; label: string; icon: LucideIcon }[] = [
  { k: "video", label: "Short Video", icon: Play },
  { k: "image", label: "Images", icon: ImageIcon },
  { k: "text", label: "Text", icon: FileText },
];
const types: { t: string; label: string; icon: LucideIcon; kind: Kind }[] = [
  { t: "promo_video", label: "Product Promo Video", icon: Play, kind: "video" },
  { t: "product_image", label: "Product Image", icon: ImageIcon, kind: "image" },
  { t: "lifestyle_video", label: "Lifestyle Video", icon: Video, kind: "video" },
  { t: "story_video", label: "Brand Story Video", icon: Clapperboard, kind: "video" },
  { t: "text_post", label: "Text Post", icon: FileText, kind: "text" },
];
const sel = "h-10 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";

function Box({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-xl border border-shop-line bg-shop-surface p-4 shadow-sm", className)}>{children}</section>;
}

export function ContentView({ businessType }: { businessType?: string | null }) {
  const banner = businessImagery(businessType);
  const qc = useQueryClient();
  const getFn = useServerFn(getOsContent);
  const genFn = useServerFn(generateOsContent);
  const refreshFn = useServerFn(refreshOsVideos);
  const charFn = useServerFn(createOsCharacter);
  const delFn = useServerFn(deleteOsContent);
  const updFn = useServerFn(updateOsContent);
  const reelFn = useServerFn(submitReel);
  const { data } = useQuery({ queryKey: ["os-content"], queryFn: () => getFn() });
  const brand = data?.brand;
  const rendering = (data?.items ?? []).some((i) => i.status === "rendering");
  useEffect(() => {
    if (!rendering) return;
    const t = setInterval(async () => { const r = await refreshFn(); if (r.changed) qc.invalidateQueries({ queryKey: ["os-content"] }); }, 15000);
    return () => clearInterval(t);
  }, [rendering, refreshFn, qc]);
  const [kind, setKind] = useState<Kind>("video");
  const [type, setType] = useState("promo_video");
  const [charId, setCharId] = useState<string>("");
  const [f, setF] = useState({ product: "", message: "", price: "", vibe: "Modern & Clean", length: "8 seconds", background: "Studio (minimal)" });
  const [busy, setBusy] = useState(false);
  const [sel_, setSel] = useState<string | null>(null);
  const [newChar, setNewChar] = useState<{ name: string; description: string; photo: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const refresh = () => qc.invalidateQueries({ queryKey: ["os-content"] });
  const out: OsContentItem | undefined = (data?.items ?? []).find((i) => i.id === sel_) ?? data?.items[0];
  const character = data?.characters.find((c) => c.id === charId);

  async function generate() {
    if (f.product.trim().length < 2 || f.message.trim().length < 5) { toast.error("Add the product and a key message."); return; }
    setBusy(true);
    const r = await genFn({ data: { kind, content_type: type, character_id: charId || null, product: f.product, message: f.message, price: f.price, style: f.vibe, length: f.length, background: f.background } })
      .catch((e: Error) => ({ ok: false, error: e.message, id: undefined as string | undefined }));
    setBusy(false);
    refresh();
    if (!r.ok) { toast.error(r.error ?? "Generation failed"); return; }
    if (r.id) setSel(r.id);
    toast.success(kind === "video" ? "Video is rendering — it appears here in a few minutes." : "Content ready and saved to your library");
  }

  async function saveChar() {
    if (!newChar) return;
    setBusy(true);
    const r = await charFn({ data: newChar }).catch((e: Error) => ({ ok: false, error: e.message, id: "" }));
    setBusy(false);
    if (!r.ok) { toast.error(r.error ?? "Could not save"); return; }
    setNewChar(null); setCharId(r.id); refresh(); toast.success("Brand character created");
  }

  function pickPhoto(file: File | undefined) {
    if (!file || !newChar) return;
    if (file.size > 5_000_000) { toast.error("Photo must be under 5 MB"); return; }
    const rd = new FileReader();
    rd.onload = () => setNewChar({ ...newChar, photo: String(rd.result) });
    rd.readAsDataURL(file);
  }

  const [filter, setFilter] = useState<"all" | "ready" | "scheduled" | "posted">("all");
  const all = data?.items ?? [];
  const count = (k: string) => all.filter((i) => i.status === k).length;
  const recent = all.filter((i) => filter === "all" || i.status === filter);
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <Box className="relative overflow-hidden p-0">
          <img src={banner.src} alt={banner.alt} width={768} height={512} className="absolute inset-y-0 right-0 hidden h-full w-1/2 object-cover md:block" />
          <div className="relative p-5 md:w-3/5 md:bg-gradient-to-r md:from-shop-surface md:via-shop-surface md:to-transparent">
            <p className="text-xs font-semibold uppercase tracking-wider">Content generation</p>
            <h1 className="mt-2 font-shop-display text-2xl font-bold leading-tight">Create stunning content for your brand — in minutes.</h1>
            <p className="mt-3 text-sm text-shop-muted">AI-written videos, images and text tailored to your business. Keep your brand consistent and your audience engaged.</p>
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              {([[Zap, "AI generated content"], [Palette, "Your brand style"], [Video, "Videos, images & text"], [CalendarDays, "Schedule & publish"]] as const).map(([I, t]) => (
                <span key={t} className="flex items-center gap-2"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-shop-coral text-shop-on-coral"><I className="size-4" /></span>{t}</span>
              ))}
            </div>
          </div>
        </Box>

        <div className="grid gap-4 2xl:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <Box className="grid grid-cols-3 gap-2 p-2">
              {kinds.map((x) => (
                <button key={x.k} onClick={() => { setKind(x.k); setType(types.find((t) => t.kind === x.k)!.t); }} className={cn("flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold", kind === x.k ? "bg-shop-coral text-shop-on-coral" : "hover:bg-shop-line/40")}>
                  <x.icon className="size-4" />{x.label}
                </button>
              ))}
            </Box>
            <Box className="space-y-6">
              <div>
                <h3 className="font-semibold">1. Choose your brand character</h3>
                <p className="text-xs text-shop-muted">Use a consistent model across images and videos{brand?.["brand_name"] ? ` for ${brand["brand_name"]}` : ""}.</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {character?.image_url ? <img src={character.image_url} alt={character.name} className="size-16 rounded-lg object-cover" /> : <span className="flex size-16 items-center justify-center rounded-lg bg-shop-line/40 text-xs">None</span>}
                  <select className={cn(sel, "w-48")} value={charId} onChange={(e) => setCharId(e.target.value)}>
                    <option value="">No character</option>
                    {data?.characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <button onClick={() => setNewChar({ name: "", description: "", photo: "" })} className="flex items-center gap-1 rounded-md border border-dashed border-shop-line px-3 py-2 text-xs font-semibold"><Plus className="size-3" />Create new character</button>
                </div>
                {newChar && (
                  <div className="mt-3 grid gap-2 rounded-lg border border-shop-line p-3 sm:grid-cols-2">
                    <input className={sel} placeholder="Name, e.g. Ami" value={newChar.name} onChange={(e) => setNewChar({ ...newChar, name: e.target.value })} />
                    <input className={sel} placeholder="Describe the look (age, style, hair…)" value={newChar.description} onChange={(e) => setNewChar({ ...newChar, description: e.target.value })} />
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
                    <button onClick={() => fileRef.current?.click()} className="rounded-md border border-shop-line px-3 py-2 text-xs">{newChar.photo ? "Photo added ✓" : "Upload a photo (or leave empty to generate one)"}</button>
                    <div className="flex gap-2"><button disabled={busy} onClick={saveChar} className="flex-1 rounded-md bg-shop-coral px-3 py-2 text-xs font-semibold text-shop-on-coral">{busy ? "Saving…" : "Save character"}</button><button onClick={() => setNewChar(null)} className="rounded-md border border-shop-line px-3 py-2 text-xs">Cancel</button></div>
                  </div>
                )}
              </div>
              <div>
                <h3 className="font-semibold">2. What do you want to create?</h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {types.map((x) => (
                    <button key={x.t} onClick={() => { setType(x.t); setKind(x.kind); }} className={cn("flex flex-col items-center gap-2 rounded-lg border p-3 text-center text-xs font-semibold", type === x.t ? "border-shop-coral bg-shop-coral/10" : "border-shop-line")}>
                      <x.icon className="size-5" />{x.label}
                    </button>
                  ))}
                </div>
              </div>
              {kind === "video" && (
                <div>
                  <h3 className="font-semibold">Pick a video template</h3>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {videoTemplates.map((t) => (
                      <button key={t.id} onClick={() => setType(t.id)} className={cn("rounded-lg border p-3 text-left", type === t.id ? "border-shop-coral bg-shop-coral/10" : "border-shop-line")}>
                        <span className="block text-sm font-semibold">{t.name}</span>
                        <span className="block text-xs text-shop-muted">{t.blurb}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <h3 className="font-semibold">3. Add your content details</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <label className="text-xs">Product / collection<input className={sel} value={f.product} onChange={set("product")} placeholder="Men's oversized hoodie" /></label>
                  <label className="text-xs">Key message<input className={sel} value={f.message} onChange={set("message")} placeholder="Comfort meets style. Be part of the movement." /></label>
                  <label className="text-xs">Price (optional)<input className={sel} value={f.price} onChange={set("price")} placeholder="GH₵ 280" /></label>
                  <label className="text-xs">Style / vibe<select className={sel} value={f.vibe} onChange={set("vibe")}>{["Modern & Clean", "Bold & Loud", "Luxury", "Playful"].map((o) => <option key={o}>{o}</option>)}</select></label>
                  <label className="text-xs">Video length<select className={sel} value={f.length} onChange={set("length")} disabled={kind !== "video"}>{["8 seconds", "15 seconds", "30 seconds"].map((o) => <option key={o}>{o}</option>)}</select></label>
                  <label className="text-xs">Background<select className={sel} value={f.background} onChange={set("background")}>{["Studio (minimal)", "Outdoor street", "Shop interior", "Brand yellow"].map((o) => <option key={o}>{o}</option>)}</select></label>
                </div>
              </div>
              <button onClick={generate} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-lg bg-shop-coral py-3 font-semibold text-shop-on-coral disabled:opacity-60 sm:w-64">
                <Sparkles className="size-4" />{busy ? "Generating…" : "Generate content"}
              </button>
            </Box>
          </div>

          <Box className="flex flex-col">
            <h3 className="font-semibold">Preview</h3>
            <p className="text-xs text-shop-muted">{out ? `${out.product} · ${out.status === "posted" ? "Posted" : out.status === "scheduled" && out.scheduled_for ? `Scheduled ${new Date(out.scheduled_for).toLocaleString()}` : out.status}` : "Your generated content shows here."}</p>
            <div className="relative mt-3 flex min-h-80 flex-1 items-center justify-center overflow-hidden rounded-lg bg-shop-green">
              {out?.video_url ? <video src={out.video_url} controls className="h-full w-full object-cover" />
                : out?.image_url ? <img src={out.image_url} alt={out.product} className="h-full w-full object-cover" />
                : out?.status === "rendering" || busy ? <p className="p-4 text-center text-sm text-shop-canvas">Generating… videos take a few minutes.</p>
                : out?.status === "failed" ? <p className="p-4 text-center text-sm text-shop-canvas">{out.error}</p>
                : out ? null : <img src={banner.src} alt={banner.alt} width={768} height={512} loading="lazy" className="h-full w-full object-cover object-right" />}
            </div>
            {out?.caption && <textarea key={out.id} defaultValue={out.caption} onBlur={async (e) => { if (e.target.value !== out.caption) { await updFn({ data: { id: out.id, caption: e.target.value } }); refresh(); toast.success("Caption saved"); } }} className="mt-3 h-28 w-full rounded-md border border-shop-line bg-shop-surface p-2 text-sm" />}
            {out && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <input type="datetime-local" className={sel} defaultValue={out.scheduled_for?.slice(0, 16) ?? ""} key={`s${out.id}`} onChange={async (e) => { await updFn({ data: { id: out.id, scheduled_for: e.target.value ? new Date(e.target.value).toISOString() : null } }); refresh(); toast.success(e.target.value ? "Scheduled" : "Unscheduled"); }} />
                <button onClick={async () => { await updFn({ data: { id: out.id, posted: out.status !== "posted", scheduled_for: out.scheduled_for } }); refresh(); toast.success(out.status === "posted" ? "Marked as not posted" : "Marked as posted"); }} className="col-span-2 rounded-lg border border-shop-line py-2 text-sm font-semibold">{out.status === "posted" ? "Posted ✓ — undo" : "Mark as posted"}</button>
                <button onClick={() => { if (out.caption) { navigator.clipboard.writeText(out.caption); toast.success("Caption copied"); } }} className="flex items-center justify-center gap-2 rounded-lg bg-shop-coral py-2.5 text-sm font-semibold text-shop-on-coral"><BookmarkPlus className="size-4" />Copy caption</button>
                {out.video_url && (
                  <button onClick={async () => { const r = await reelFn({ data: { content_id: out.id } }); if (r.ok) toast.success(r.status === "approved" ? "Already live on KnL Reels" : "Sent to KnL for approval — it shows on Reels once approved"); else toast.error(r.error ?? "Could not submit"); }} className="col-span-2 rounded-lg border border-shop-line py-2 text-sm font-semibold">Submit to KnL Reels</button>
                )}
              </div>
            )}
          </Box>
        </div>
      </div>

      <aside className="space-y-4">
        <Box>
          <h3 className="font-semibold">Your brand assets</h3>
          <div className="mt-3 rounded-lg border border-shop-line p-4">
            <div className="flex items-center justify-between"><p className="text-sm font-semibold">Brand style</p><Link to="/os" search={{ m: "setup" }} className="text-xs">Manage</Link></div>
            <div className="mt-3 flex items-center gap-3">
              <span className="flex size-14 items-center justify-center rounded-lg bg-shop-green font-shop-display text-sm font-bold text-shop-coral">{(brand?.["brand_name"] || "KnL").slice(0, 6)}</span>
              <span className="size-5 rounded-full bg-shop-coral" /><span className="size-5 rounded-full bg-shop-green" /><span className="size-5 rounded-full border border-shop-line bg-shop-canvas" />
            </div>
            <p className="mt-2 text-xs text-shop-muted">{brand?.["tagline"] || "Add a tagline in your brand kit."}</p>
          </div>
        </Box>
        <Box>
          <div className="flex items-center justify-between"><h3 className="font-semibold">Recent content</h3><span className="text-xs text-shop-muted">{data?.items.length ?? 0} saved</span></div>
          <div className="mt-2 flex flex-wrap gap-1">
            {([["all", `All ${all.length}`], ["ready", `Ready ${count("ready")}`], ["scheduled", `Scheduled ${count("scheduled")}`], ["posted", `Posted ${count("posted")}`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={cn("rounded-full border px-2 py-0.5 text-xs font-semibold", filter === k ? "border-shop-coral bg-shop-coral/20" : "border-shop-line")}>{l}</button>
            ))}
          </div>
          <div className="mt-3 max-h-[28rem] space-y-3 overflow-auto">
            {recent.length === 0 && <p className="text-xs text-shop-muted">{all.length ? "Nothing in this view." : "Nothing generated yet."}</p>}
            {recent.map((p) => (
              <div key={p.id} className="flex items-center gap-2 border-b border-shop-line pb-3 last:border-0">
                <button onClick={() => setSel(p.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  {p.image_url ? <img src={p.image_url} alt="" className="size-12 rounded object-cover" /> : <span className="flex size-12 items-center justify-center rounded bg-shop-line/40 text-xs capitalize">{p.kind}</span>}
                  <span className="min-w-0"><span className="block text-xs font-semibold capitalize">{p.kind}</span><span className="block truncate text-sm">{p.product}</span><span className="block text-xs text-shop-muted">{p.scheduled_for ? `Scheduled ${new Date(p.scheduled_for).toLocaleString()}` : new Date(p.created_at).toLocaleDateString()}</span></span>
                </button>
                <span className="shrink-0 rounded-full bg-shop-coral/20 px-2 py-0.5 text-xs font-semibold capitalize">{p.status}</span>
                <button aria-label="Delete" onClick={async () => { await delFn({ data: { id: p.id } }); refresh(); }}><Trash2 className="size-4 text-shop-muted" /></button>
              </div>
            ))}
          </div>
        </Box>
        <Box className="bg-shop-coral/15">
          <p className="flex items-center gap-2 font-semibold"><Lightbulb className="size-4" />Pro tip</p>
          <p className="mt-1 text-xs">Keep your brand consistent by using the same character, colours and messaging across all content.</p>
        </Box>
        <Box className="bg-shop-green text-shop-canvas">
          <p className="flex items-center gap-2 font-semibold"><CalendarDays className="size-5 text-shop-coral" />Plan your content</p>
          <p className="mt-1 text-xs text-shop-canvas/70">Schedule posts across your connected channels and let KnL handle the rest.</p>
          <Link to="/os" search={{ m: "social" }} className="mt-3 inline-flex rounded-md bg-shop-coral px-4 py-2 text-sm font-semibold text-shop-on-coral">Go to channels →</Link>
        </Box>
      </aside>
    </div>
  );
}
