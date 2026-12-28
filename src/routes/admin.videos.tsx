import { createFileRoute } from "@tanstack/react-router";

function UploadReelSection({ onPublished }: { onPublished: () => void }) {
  const pubFn = useServerFn(adminPublishReel);
  const fileRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!cover) { setCoverPreview(""); return; }
    const url = URL.createObjectURL(cover);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [cover]);

  async function upload() {
    const file = fileRef.current?.files?.[0];
    if (!file) { toast.error("Choose a video file first"); return; }
    if (!file.type.startsWith("video/")) { toast.error("That file is not a video"); return; }
    setBusy(true);
    const uploadedPaths: string[] = [];
    let published = false;
    try {
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-60);
      const path = `${Date.now()}-${safe}`;
      const { error } = await supabase.storage.from("reels").upload(path, file, { contentType: file.type });
      if (error) { toast.error("Upload failed — try a smaller video"); return; }
      uploadedPaths.push(path);
      let thumbnailUrl: string | undefined;
      if (cover) {
        const extension = cover.type === "image/png" ? "png" : cover.type === "image/webp" ? "webp" : "jpg";
        const coverPath = `cover-${crypto.randomUUID()}.${extension}`;
        const { error: coverError } = await supabase.storage.from("reels").upload(coverPath, cover, { contentType: cover.type });
        if (coverError) throw new Error("Cover upload failed. Please try again.");
        uploadedPaths.push(coverPath);
        thumbnailUrl = `/api/public/reel-video/${coverPath}`;
      }
      const r = await pubFn({
        data: {
          video_url: `/api/public/reel-video/${path}`,
          thumbnail_url: thumbnailUrl,
          title: title.trim() || file.name.replace(/\.[^.]+$/, ""),
          caption: caption.trim(),
        },
      });
      if (r.ok) {
        published = true;
        toast.success("Video uploaded and live on reels");
        setTitle(""); setCaption("");
        setCover(null);
        if (coverRef.current) coverRef.current.value = "";
        if (fileRef.current) fileRef.current.value = "";
        onPublished();
      } else toast.error("Uploaded, but publishing failed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed. Please try again.");
    } finally {
      if (!published && uploadedPaths.length) await supabase.storage.from("reels").remove(uploadedPaths);
      setBusy(false);
    }
  }

  return (
    <section>
      <h2 className={label}>Upload a video</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Upload your own video and it goes straight onto the public <a href="/reels" target="_blank" rel="noreferrer" className="underline">reels page</a>. Up to 200MB.
      </p>
      <div className="mt-3 grid gap-3 border border-border bg-card p-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs">Video
          <Input ref={fileRef} type="file" accept="video/*" disabled={busy} className="cursor-pointer" />
        </label>
        <label className="space-y-1 text-xs">Cover picture (optional)
          <Input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="cursor-pointer" onChange={(e) => {
            const selected = e.target.files?.[0];
            if (selected && !["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
              toast.error("Choose a JPG, PNG or WebP picture"); e.target.value = ""; setCover(null); return;
            }
            setCover(selected ?? null);
          }} />
        </label>
        {coverPreview && <div className="flex items-center gap-3 sm:col-span-2">
          <img src={coverPreview} alt="Selected reel cover" className="h-32 w-24 shrink-0 bg-muted object-contain" />
          <Button variant="outline" size="sm" disabled={busy} onClick={() => { setCover(null); if (coverRef.current) coverRef.current.value = ""; }}>Remove picture</Button>
        </div>}
        <Input value={title} disabled={busy} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" />
        <Input value={caption} disabled={busy} onChange={(e) => setCaption(e.target.value)} placeholder="Caption (optional)" />
        <Button onClick={upload} disabled={busy}>{busy ? "Uploading…" : "Upload & publish"}</Button>
      </div>
      <LinkImport onPublished={onPublished} />
    </section>
  );
}

function LinkImport({ onPublished }: { onPublished: () => void }) {
  const importFn = useServerFn(adminImportReelFromLink);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!/^https?:\/\//i.test(url.trim())) { toast.error("Paste a full link starting with https://"); return; }
    setBusy(true);
    try {
      const r = await importFn({ data: { url: url.trim(), title, caption } });
      if (r.ok) { toast.success("Video brought in and live on reels"); setUrl(""); setTitle(""); setCaption(""); onPublished(); }
      else toast.error(r.error ?? "Could not bring in that video");
    } catch { toast.error("Could not bring in that video"); } finally { setBusy(false); }
  }
  return (
    <div className="mt-4">
      <h3 className={label}>Or paste a video link</h3>
      <p className="mt-1 text-xs text-muted-foreground">We grab the video from the link and publish it like an upload. Up to 100MB. Some sites hide their videos and can't be used.</p>
      <div className="mt-2 grid gap-3 border border-border bg-card p-3 sm:grid-cols-2">
        <Input className="sm:col-span-2" value={url} disabled={busy} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        <Input value={title} disabled={busy} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" />
        <Input value={caption} disabled={busy} onChange={(e) => setCaption(e.target.value)} placeholder="Caption (optional)" />
        <Button onClick={go} disabled={busy}>{busy ? "Bringing in…" : "Import & publish"}</Button>
      </div>
    </div>
  );
}
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { adminImportReelFromLink, adminPublishReel, listAllReels, reviewReel } from "@/lib/reels.functions";
import { createAd, listAllAds, listMallProductsForAds, updateAd, type MallProductOption } from "@/lib/ads.functions";
import { videoTemplates } from "@/lib/video-templates";
import promo from "@/assets/videos/knl-business-os-mall-promo.mp4.asset.json";
import explainer from "@/assets/videos/knl-infographic-explainer.mp4.asset.json";
import explainerMobile from "@/assets/videos/knl-infographic-explainer-mobile-9x16.mp4.asset.json";

export const Route = createFileRoute("/admin/videos")({
  ssr: false,
  head: () => ({ meta: [{ title: "Videos & reels — KnL admin" }, { name: "description", content: "Manage KnL videos, uploaded reel covers, client submissions and KnL Ads." }, { property: "og:title", content: "Videos & reels — KnL admin" }, { property: "og:description", content: "Manage KnL videos, uploaded reel covers, client submissions and KnL Ads." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: AdminVideos,
});

const knlVideos = [
  { url: promo.url, title: "KnL Business OS & Mall — anime promo", template: "Anime motion" },
  { url: explainer.url, title: "How KnL works — infographic explainer", template: "Infographic explainer" },
  { url: explainerMobile.url, title: "How KnL works — phone version", template: "Infographic explainer" },
];
const label = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground";

function AdminVideos() {
  const qc = useQueryClient();
  const listFn = useServerFn(listAllReels);
  const pubFn = useServerFn(adminPublishReel);
  const revFn = useServerFn(reviewReel);
  const { data: reels = [] } = useQuery({ queryKey: ["admin-reels"], queryFn: () => listFn() });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-reels"] });
  const live = new Set(reels.filter((r) => r.status === "approved").map((r) => r.video_url));
  const pending = reels.filter((r) => r.status === "pending");
  const others = reels.filter((r) => r.status !== "pending");

  async function review(id: string, action: "approved" | "rejected" | "delete") {
    const r = await revFn({ data: { id, action } });
    if (r.ok) { toast.success(action === "approved" ? "Live on reels" : action === "rejected" ? "Declined" : "Removed"); refresh(); }
    else toast.error("Could not update");
  }

  return (
    <div className="space-y-8 p-4 md:p-6">
      <header>
        <p className={label}>Content</p>
        <h1 className="text-2xl font-semibold">Videos & reels</h1>
        <p className="text-sm text-muted-foreground">Your KnL videos, client submissions, and what shows on the public <a href="/reels" target="_blank" rel="noreferrer" className="underline">reels page</a>.</p>
      </header>

      <UploadReelSection onPublished={refresh} />

      <section>
        <h2 className={label}>KnL videos</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {knlVideos.map((v) => (
            <div key={v.url} className="border border-border bg-card p-3">
              <video src={v.url} controls preload="metadata" className="aspect-video w-full bg-muted object-contain" />
              <p className="mt-2 text-sm font-medium">{v.title}</p>
              <p className={label}>Template · {v.template}</p>
              <div className="mt-2 flex gap-2">
                {live.has(v.url)
                  ? <span className="text-xs font-mono text-tier1">● LIVE ON REELS</span>
                  : <Button size="sm" onClick={async () => { const r = await pubFn({ data: { video_url: v.url, title: v.title, caption: "" } }); if (r.ok) { toast.success("Published to reels"); refresh(); } else toast.error("Could not publish"); }}>Publish to reels</Button>}
                <a href={v.url} download className="text-xs underline self-center">Download</a>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className={label}>Waiting for approval · {pending.length}</h2>
        {pending.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No client videos waiting.</p>}
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pending.map((r) => (
            <div key={r.id} className="border border-border bg-card p-3">
              <video src={r.video_url} poster={r.thumbnail_url || undefined} controls preload="metadata" className="aspect-[9/16] w-full bg-muted object-cover" />
              <p className="mt-2 text-sm font-medium">{r.title || "Untitled"}</p>
              <p className="text-xs text-muted-foreground">{r.business_name || "Client"}</p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" onClick={() => review(r.id, "approved")}>Approve</Button>
                <Button size="sm" variant="outline" onClick={() => review(r.id, "rejected")}>Decline</Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className={label}>Handled · {others.length}</h2>
        <div className="mt-3 divide-y divide-border border border-border">
          {others.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
              <span className={`font-mono text-xs uppercase ${r.status === "approved" ? "text-tier1" : "text-muted-foreground"}`}>{r.status === "approved" ? "Live" : "Declined"}</span>
              <span className="min-w-0 flex-1 truncate">{r.title || "Untitled"} <span className="text-muted-foreground">· {r.business_name}</span></span>
              {r.status === "approved"
                ? <Button size="sm" variant="outline" onClick={() => review(r.id, "rejected")}>Take down</Button>
                : <Button size="sm" variant="outline" onClick={() => review(r.id, "approved")}>Approve</Button>}
              <Button size="sm" variant="ghost" onClick={() => review(r.id, "delete")}>Remove</Button>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className={label}>Templates clients can use</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {videoTemplates.map((t) => (
            <div key={t.id} className="border border-border p-3"><p className="text-sm font-medium">{t.name}</p><p className="text-xs text-muted-foreground">{t.blurb}</p></div>
          ))}
        </div>
      </section>

      <AdsSection />
    </div>
  );
}

function AdsSection() {
  const qc = useQueryClient();
  const listFn = useServerFn(listAllAds);
  const makeFn = useServerFn(createAd);
  const updFn = useServerFn(updateAd);
  const productsFn = useServerFn(listMallProductsForAds);
  const { data: ads = [] } = useQuery({ queryKey: ["admin-ads"], queryFn: () => listFn() });
  const { data: products = [] } = useQuery({ queryKey: ["admin-ads-products"], queryFn: () => productsFn() });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-ads"] });
  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [adLabel, setAdLabel] = useState("KnL Ad");
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [productQuery, setProductQuery] = useState("");

  const filteredProducts = products.filter((p) => {
    const q = productQuery.trim().toLowerCase();
    return !q || p.title.toLowerCase().includes(q) || p.store_name.toLowerCase().includes(q);
  });

  function pickProduct(p: MallProductOption) {
    setTitle(p.title);
    setImageUrl(p.image_url);
    setLinkUrl(p.url);
    setPickerOpen(false);
    toast.success(`"${p.title}" loaded — review and click Add ad`);
  }

  async function add() {
    if (!imageUrl.trim()) { toast.error("Add an image link for the ad"); return; }
    setBusy(true);
    const r = await makeFn({ data: { title: title.trim(), image_url: imageUrl.trim(), link_url: linkUrl.trim(), label: adLabel.trim() || "KnL Ad", sort_order: 0 } });
    setBusy(false);
    if (r.ok) { toast.success("Ad added — it's live on the reels page"); setTitle(""); setImageUrl(""); setLinkUrl(""); refresh(); }
    else toast.error("Could not add the ad");
  }

  async function act(id: string, action: "toggle" | "delete") {
    const r = await updFn({ data: { id, action } });
    if (r.ok) { toast.success(action === "toggle" ? "Updated" : "Ad removed"); refresh(); }
    else toast.error("Could not update");
  }

  return (
    <section>
      <h2 className={label}>KnL ads · {ads.length}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        These show beside the videos on the public <a href="/reels" target="_blank" rel="noreferrer" className="underline">reels page</a>. Add a product or offer image and where it should link to.
      </p>

      <div className="mt-3 grid gap-2 border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-5">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, e.g. Ankara two-piece" />
        <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Image link (https://…)" />
        <Input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="Where it links to (https://…)" />
        <Input value={adLabel} onChange={(e) => setAdLabel(e.target.value)} placeholder="Label, e.g. KnL Ad" />
        <Button onClick={add} disabled={busy}>{busy ? "Adding…" : "Add ad"}</Button>
      </div>

      <div className="mt-3 border border-border bg-card">
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          className="flex w-full items-center justify-between p-3 text-left text-sm font-medium"
        >
          <span>Pick a KnL Mall product <span className="text-muted-foreground">({products.length} with photos)</span></span>
          <span className="text-xs text-muted-foreground">{pickerOpen ? "Hide" : "Show"}</span>
        </button>
        {pickerOpen && (
          <div className="border-t border-border p-3">
            <Input
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
              placeholder="Search products or stores…"
              className="mb-3"
            />
            {filteredProducts.length === 0 && (
              <p className="text-sm text-muted-foreground">No products match. Products need a photo to appear here.</p>
            )}
            <div className="grid max-h-96 gap-3 overflow-y-auto sm:grid-cols-3 lg:grid-cols-5">
              {filteredProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => pickProduct(p)}
                  className="border border-border text-left transition-colors hover:border-primary/60"
                >
                  <img src={p.image_url} alt={p.title} loading="lazy" className="aspect-square w-full bg-muted object-cover" />
                  <div className="p-2">
                    <p className="truncate text-xs font-medium">{p.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {p.price != null ? `${p.currency} ${p.price}` : "No price"} · {p.store_name}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {ads.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No ads yet. Add one above and it appears beside the reels.</p>}
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ads.map((a) => (
          <div key={a.id} className="border border-border bg-card p-3">
            <div className="relative">
              <img src={a.image_url} alt={a.title || "Ad"} className="aspect-[4/5] w-full bg-muted object-cover" />
              <span className="absolute left-2 top-2 bg-foreground/80 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.14em] text-background">{a.label}</span>
            </div>
            <p className="mt-2 truncate text-sm font-medium">{a.title || "Untitled ad"}</p>
            <p className="truncate text-xs text-muted-foreground">{a.link_url || "No link"}</p>
            <div className="mt-2 flex items-center gap-2">
              <span className={`font-mono text-xs uppercase ${a.active ? "text-tier1" : "text-muted-foreground"}`}>{a.active ? "● Live" : "○ Off"}</span>
              <Button size="sm" variant="outline" className="ml-auto" onClick={() => act(a.id, "toggle")}>{a.active ? "Switch off" : "Switch on"}</Button>
              <Button size="sm" variant="ghost" onClick={() => act(a.id, "delete")}>Remove</Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
