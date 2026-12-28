import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  checkMarketingVideo,
  createCustomVideo,
  deleteMarketingPost,
  generateMarketingCopy,
  generateMarketingImage,
  getMarketingStudio,
  publishMarketingPost,
  saveMarketingPost,
  startMarketingVideo as startMarketingVideoFn,
} from "@/lib/marketing.functions";
import {
  imageStyles,
  brandLook,
  marketingAngles,
  type MarketingChannel,
  type MarketingPost,
} from "@/lib/marketing";
import {
  getAwarenessEngine,
  runAwarenessNow,
  saveAwarenessEngine,
} from "@/lib/awareness.functions";
import {
  awarenessCadence,
  awarenessFocus,
  awarenessMedia,
  awarenessStyles,
  defaultAwareness,
  type AwarenessSettings,
} from "@/lib/awareness";
import { SocialChannels } from "@/components/oasis/social-channels";
import { ImageField } from "@/components/market/image-field";
import { GalleryEditor } from "@/components/market/gallery-editor";
import { listSocialChannels } from "@/lib/social-channels.functions";
import type { SocialChannel, SocialPublication } from "@/lib/social-channels";
import { platformLabel, socialPlatforms } from "@/lib/social";
import { cn } from "@/lib/utils";
import { CreativeDirectionPanel } from "@/components/oasis/creative-direction";
import { OwnPostComposer } from "@/components/oasis/own-post-composer";


export const Route = createFileRoute("/admin/marketing")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Marketing studio — KnL admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: MarketingStudioPage,
});

const label = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground";

function Field({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className={label}>{title}</span>
      {children}
    </label>
  );
}

function MarketingStudioPage() {
  const qc = useQueryClient();
  const load = useServerFn(getMarketingStudio);
  const { data, isLoading, error } = useQuery({
    queryKey: ["marketing-studio"],
    queryFn: () => load(),
  });

  const loadChannels = useServerFn(listSocialChannels);
  const { data: wired } = useQuery({
    queryKey: ["marketing-channels"],
    queryFn: () =>
      loadChannels() as Promise<{
        channels: SocialChannel[];
        publications: SocialPublication[];
      }>,
  });

  const refresh = () => void qc.invalidateQueries({ queryKey: ["marketing-studio"] });

  const [search, setSearch] = useState("");
  const [storeId, setStoreId] = useState<string>("");
  const [listingId, setListingId] = useState<string>("");
  const [angle, setAngle] = useState("promo");
  const [platform, setPlatform] = useState("instagram");
  const [notes, setNotes] = useState("");
  const [cta, setCta] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const listings = data?.listings ?? [];
  const shops = data?.shops ?? [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const scoped = storeId ? listings.filter((l) => l.store_id === storeId) : listings;
    if (!q) return scoped.slice(0, 60);
    return scoped
      .filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.store_name.toLowerCase().includes(q) ||
          (l.category ?? "").toLowerCase().includes(q),
      )
      .slice(0, 60);
  }, [listings, search, storeId]);

  const write = useServerFn(generateMarketingCopy);
  const writing = useMutation({
    mutationFn: () =>
      write({
        data: {
          listing_id: listingId || null,
          store_id: storeId || null,
          angle,
          platform,
          notes,
          cta,
          link: "",
        },
      }) as Promise<{ ok: boolean; error: string | null; id: string | null }>,
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error ?? "Could not write the post");
        return;
      }
      toast.success("Post written");
      setSelected(res.id);
      refresh();
    },
  });

  const posts = data?.posts ?? [];
  const active = posts.find((p) => p.id === selected) ?? posts[0] ?? null;

  if (error) {
    return (
      <div className="p-8 text-sm text-muted-foreground">
        {(error as Error).message}
      </div>
    );
  }

  return (
    <div className="space-y-5 p-4 md:p-6">
      <header>
        <p className={label}>Marketing studio</p>
        <h1 className="mt-1 text-lg font-semibold tracking-tight">
          Market KnL Mall and promote any shop&apos;s products
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Posts are written, illustrated and filmed here, then sent to every page connected on this
          account.
          {data?.channels?.length
            ? ` Connected pages: ${data.channels.map((c) => c.account_label).join(", ")}.`
            : " No pages are connected on this account yet."}
        </p>
      </header>

      {isLoading && <p className="text-xs text-muted-foreground">Loading…</p>}

      {data && !data.brand && (
        <p className="border border-amber-500/40 px-3 py-2 text-[11px] text-amber-600">
          This account has no brand kit yet — set it up in the Engine content studio so posts sound
          like KnL.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
        {/* Brief */}
        <section className="panel space-y-3 p-4">
          <h2 className="text-sm font-semibold tracking-tight">1. What are we posting?</h2>

          <Field title="Promote a shop (optional)">
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => {
                  setStoreId("");
                  setListingId("");
                }}
                className={cn(
                  "border px-2 py-1 text-[11px]",
                  storeId === ""
                    ? "border-tier1 bg-tier1-soft text-foreground"
                    : "border-border text-muted-foreground",
                )}
              >
                All shops
              </button>
              {shops.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setStoreId(s.id);
                    setListingId("");
                  }}
                  className={cn(
                    "border px-2 py-1 text-[11px]",
                    storeId === s.id
                      ? "border-tier1 bg-tier1-soft text-foreground"
                      : "border-border text-muted-foreground",
                  )}
                  title={`${s.listing_count} listings`}
                >
                  {s.display_name}
                  <span className="ml-1 tabular-nums opacity-60">{s.listing_count}</span>
                </button>
              ))}
            </div>
            {storeId && !listingId ? (
              <p className="mt-1 text-[11px] text-muted-foreground">
                The post will spotlight this whole shop and everything it sells. Pick one listing
                below to promote a single item instead.
              </p>
            ) : null}
          </Field>

          <Field title="Promote a listing (optional)">
            <Input
              placeholder="Search products, services or shops…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Field>
          <div className="max-h-56 space-y-1 overflow-y-auto border border-border p-1">
            <button
              onClick={() => setListingId("")}
              className={cn(
                "w-full px-2 py-1.5 text-left text-[11px]",
                listingId === "" ? "bg-tier1-soft text-foreground" : "text-muted-foreground",
              )}
            >
              {storeId ? "No single listing — spotlight the whole shop" : "No listing — market the platform itself"}
            </button>
            {filtered.map((l) => (
              <button
                key={l.id}
                onClick={() => setListingId(l.id)}
                className={cn(
                  "flex w-full items-center gap-2 px-2 py-1.5 text-left text-[11px]",
                  listingId === l.id ? "bg-tier1-soft text-foreground" : "text-muted-foreground",
                )}
              >
                {l.image_url && (
                  <img src={l.image_url} alt="" className="size-7 shrink-0 object-cover" />
                )}
                <span className="flex-1 truncate">
                  {l.title}
                  <span className="ml-1 opacity-60">· {l.store_name}</span>
                </span>
                <span className="tabular shrink-0">
                  {l.currency} {l.price}
                </span>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="px-2 py-2 text-[11px] text-muted-foreground">No listings matched.</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field title="Angle">
              <select
                value={angle}
                onChange={(e) => setAngle(e.target.value)}
                className="border border-border bg-background px-3 py-2 text-sm"
              >
                {marketingAngles.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field title="Written for">

              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="border border-border bg-background px-3 py-2 text-sm"
              >
                {socialPlatforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field title="What should this post say?">
            <Textarea
              rows={3}
              placeholder="Offer, deadline, price drop, why it matters…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          <Field title="Call to action">
            <Input
              placeholder="Order on KnL Mall today"
              value={cta}
              onChange={(e) => setCta(e.target.value)}
            />
          </Field>

          <Button
            className="w-full"
            disabled={writing.isPending}
            onClick={() => writing.mutate()}
          >
            {writing.isPending ? "Writing…" : "Write the post"}
          </Button>
        </section>

        {/* Working area */}
        <section className="space-y-4">
          {active ? (
            <PostEditor key={active.id} post={active} onChanged={refresh} channels={data?.channels ?? []} />
          ) : (
            <div className="panel p-6 text-xs text-muted-foreground">
              Write your first marketing post on the left.
            </div>
          )}

          <div className="panel p-4">
            <h2 className="text-sm font-semibold tracking-tight">Recent marketing posts</h2>
            <div className="mt-3 space-y-1">
              {posts.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelected(p.id)}
                  className={cn(
                    "flex w-full items-center gap-3 border border-border px-3 py-2 text-left text-[11px]",
                    active?.id === p.id ? "bg-tier1-soft" : "",
                  )}
                >
                  {p.image_url && <img src={p.image_url} alt="" className="size-8 object-cover" />}
                  <span className="flex-1 truncate">{p.title}</span>
                  {p.published_links.length > 0 && (
                    <span className="text-[10px] text-tier1">🔗 {p.published_links.length} live</span>
                  )}
                  <span className={label}>{platformLabel(p.channel)}</span>
                  <span className={label}>{p.status}</span>
                </button>
              ))}
              {posts.length === 0 && (
                <p className="text-[11px] text-muted-foreground">Nothing yet.</p>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="panel space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Upload &amp; post your own content</h2>
          <p className="mt-1 text-xs text-muted-foreground">Post your own photo, flyer or video with your caption — no AI needed.</p>
        </div>
        <OwnPostComposer scope="admin" channels={(data?.channels ?? []).map((c) => ({ id: c.id, label: c.account_label }))} onPosted={refresh} />
      </section>

      <CreativeDirectionPanel />

      <CustomVideoStudio onCreated={(id) => { if (id) setSelected(id); refresh(); }} />

      <AwarenessEngine channels={data?.channels ?? []} onChanged={refresh} />

      <section className="panel space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Connected pages</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            The pages every marketing post is sent to. Connect, edit or pause them here.
          </p>
        </div>
        <SocialChannels
          channels={wired?.channels ?? []}
          publications={wired?.publications ?? []}
          onRefresh={() => void qc.invalidateQueries({ queryKey: ["marketing-channels"] })}
        />
      </section>

    </div>
  );
}

function PostEditor({
  post,
  onChanged,
  channels,
}: {
  post: MarketingPost;
  onChanged: () => void;
  channels: MarketingChannel[];
}) {
  const channelCount = channels.length;
  const [picked, setPicked] = useState<string[]>([]);
  const targets = picked.length ? picked : channels.map((c) => c.id);
  const [body, setBody] = useState(post.body ?? "");
  const [headline, setHeadline] = useState(post.title.slice(0, 60));
  const [subtext, setSubtext] = useState("");
  const [style, setStyle] = useState("bold");
  const [brand, setBrand] = useState(true);
  const [photos, setPhotos] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [cta, setCta] = useState("Order on KnL Mall");

  const [scene, setScene] = useState("");
  const [reference, setReference] = useState("");
  const [videoBrand, setVideoBrand] = useState(true);
  const [videoStatus, setVideoStatus] = useState<string | null>(null);
  const [media, setMedia] = useState<"text" | "image" | "video" | "all">("all");

  const save = useServerFn(saveMarketingPost);
  const remove = useServerFn(deleteMarketingPost);
  const makeImage = useServerFn(generateMarketingImage);
  const startVideo = useServerFn(startMarketingVideoFn);
  const pollVideo = useServerFn(checkMarketingVideo);
  const publish = useServerFn(publishMarketingPost);

  const saving = useMutation({
    mutationFn: () => save({ data: { id: post.id, body } }) as Promise<{ ok: boolean; error: string | null }>,
    onSuccess: (r) => (r.ok ? (toast.success("Saved"), onChanged()) : toast.error(r.error ?? "Save failed")),
  });

  const imaging = useMutation({
    mutationFn: () =>
      makeImage({
        data: { id: post.id, headline, subtext, style, extra: "", brand, photos, price, cta },
      }) as Promise<{
        ok: boolean;

        error: string | null;
      }>,
    onSuccess: (r) =>
      r.ok ? (toast.success("Image ready"), onChanged()) : toast.error(r.error ?? "Image failed"),
  });

  const filming = useMutation({
    mutationFn: async () => {
      const started = (await startVideo({
        data: { id: post.id, headline, scene, aspect: "9:16" as const, brand: videoBrand, reference },
      })) as { ok: boolean; error: string | null; job_id?: string };
      if (!started.ok || !started.job_id) throw new Error(started.error ?? "Could not start the video");
      setVideoStatus("Filming… this takes 1–3 minutes");
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 8000));
        const res = (await pollVideo({ data: { id: post.id, job_id: started.job_id } })) as {
          status: string;
          url: string | null;
          error: string | null;
        };
        if (res.status === "completed") return res.url;
        if (res.status === "failed") throw new Error(res.error ?? "The video failed");
      }
      throw new Error("The video is taking unusually long — check back shortly.");
    },
    onSuccess: () => {
      setVideoStatus(null);
      toast.success("Video ready");
      onChanged();
    },
    onError: (e: Error) => {
      setVideoStatus(null);
      toast.error(e.message);
    },
  });

  const posting = useMutation({
    mutationFn: () =>
      publish({ data: { id: post.id, channel_ids: targets, media } }) as Promise<{
        ok: boolean;
        error: string | null;
        sent?: number;
      }>,
    onSuccess: (r) =>
      r.ok
        ? (toast.success(`Sent to ${r.sent} page(s)`), onChanged())
        : toast.error(r.error ?? "Publishing failed"),
  });

  const deleting = useMutation({
    mutationFn: () => remove({ data: { id: post.id } }) as Promise<{ ok: boolean }>,
    onSuccess: () => {
      toast.success("Deleted");
      onChanged();
    },
  });

  return (
    <div className="panel space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className={label}>2. Review &amp; make the media</p>
          <h2 className="text-sm font-semibold tracking-tight">{post.title}</h2>
        </div>
        <span className={label}>{platformLabel(post.channel)}</span>
      </div>

      <Textarea rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={saving.isPending} onClick={() => saving.mutate()}>
          Save text
        </Button>
        <Button variant="ghost" size="sm" onClick={() => deleting.mutate()}>
          Delete post
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2 border border-border p-3">
          <p className={label}>Flyer / image with text</p>
          <Field title="Photos for the flyer (optional)">
            <GalleryEditor images={photos} onChange={setPhotos} />
          </Field>
          <p className="text-[10px] text-muted-foreground">
            Upload up to 4 photos. The flyer keeps the products exactly as uploaded.
          </p>
          <Field title="Headline on the image">
            <Input value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={80} />
          </Field>
          <Field title="Smaller line (optional)">
            <Input value={subtext} onChange={(e) => setSubtext(e.target.value)} maxLength={120} />
          </Field>
          <Field title="Price on the flyer (optional)">
            <Input
              value={price}
              placeholder="GHS 250"
              onChange={(e) => setPrice(e.target.value)}
              maxLength={60}
            />
          </Field>
          <Field title="Call to action">
            <Input value={cta} onChange={(e) => setCta(e.target.value)} maxLength={80} />
          </Field>
          <label className="flex items-start gap-2 border border-border p-2.5">
            <input
              type="checkbox"
              checked={brand}
              onChange={(e) => setBrand(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-xs">
              Keep the brand look
              <span className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                <span
                  className="inline-block h-3 w-3 border border-border"
                  style={{ background: brandLook.base }}
                />
                <span
                  className="inline-block h-3 w-3 border border-border"
                  style={{ background: brandLook.accent }}
                />
                Plain deep navy background, white text, one amber accent.
              </span>
            </span>
          </label>
          {!brand && (
            <Field title="Look">
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="border border-border bg-background px-3 py-2 text-sm"
              >
                {imageStyles.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Button size="sm" disabled={imaging.isPending} onClick={() => imaging.mutate()}>
            {imaging.isPending ? "Designing…" : "Generate image"}
          </Button>
          {post.image_url && (
            <img src={post.image_url} alt="Generated promo" className="mt-2 w-full object-cover" />
          )}
        </div>

        <div className="space-y-2 border border-border p-3">
          <p className={label}>Short video</p>
          <ImageField
            label="Product reference photo (optional)"
            value={reference}
            onChange={setReference}
            previewClassName="h-24 w-24 object-cover"
          />
          <p className="text-[10px] text-muted-foreground">
            Upload or paste the exact product photo. The video keeps this product unchanged; leave it
            empty to use the listing photo.
          </p>
          <Field title="What should we see?">
            <Textarea
              rows={3}
              placeholder="A customer unboxing the product in a bright Accra apartment…"
              value={scene}
              onChange={(e) => setScene(e.target.value)}
            />
          </Field>

          <label className="flex items-start gap-2 border border-border p-2.5">
            <input
              type="checkbox"
              checked={videoBrand}
              onChange={(e) => setVideoBrand(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-xs">
              Keep the brand look
              <span className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                <span
                  className="inline-block h-3 w-3 border border-border"
                  style={{ background: brandLook.base }}
                />
                <span
                  className="inline-block h-3 w-3 border border-border"
                  style={{ background: brandLook.accent }}
                />
                Plain deep navy environment, white text, one amber accent.
              </span>
            </span>
          </label>
          <p className="text-[10px] text-muted-foreground">
            8 seconds, vertical, with music and the headline on screen. Video costs a lot more than an
            image — generate only when you need one.
          </p>
          <Button size="sm" disabled={filming.isPending} onClick={() => filming.mutate()}>
            {filming.isPending ? "Filming…" : "Generate video"}
          </Button>
          {videoStatus && <p className="text-[11px] text-muted-foreground">{videoStatus}</p>}
          {post.video_url && (
            <video src={post.video_url} controls className="mt-2 w-full" />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
        <div className="space-y-1">
          <p className={label}>What should go out?</p>
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: "text", label: "Text only" },
                { id: "image", label: "Text + image" },
                { id: "video", label: "Text + video" },
                { id: "all", label: "Everything" },
              ] as const
            ).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setMedia(o.id)}
                className={`border px-2 py-1 text-[11px] ${
                  media === o.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-border text-muted-foreground"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div className="w-full space-y-1">
          <p className={label}>Where should it go?</p>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setPicked([])}
              className={`border px-2 py-1 text-[11px] ${
                picked.length === 0
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground"
              }`}
            >
              All pages
            </button>
            {channels.map((c) => {
              const on = picked.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id]))
                  }
                  className={`border px-2 py-1 text-[11px] capitalize ${
                    on
                      ? "border-foreground bg-foreground text-background"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {c.platform} — {c.account_label}
                </button>
              );
            })}
          </div>
        </div>
        <Button disabled={posting.isPending || targets.length === 0} onClick={() => posting.mutate()}>
          {posting.isPending
            ? "Posting…"
            : picked.length
              ? `Post to ${picked.length} selected page(s)`
              : "Post to all connected pages"}
        </Button>
        <span className="text-[11px] text-muted-foreground">
          {channelCount === 0
            ? "Connect your pages on this account first."
            : media === "all"
              ? `${targets.length} page(s) — the caption plus every image and video on this post.`
              : `${targets.length} page(s) will receive this post.`}
        </span>
      </div>

      {(post.published_links.length > 0 || post.deliveries.length > 0) && (
        <div className="space-y-1 border border-border p-3">
          <p className={label}>Where this post went</p>
          {post.published_links.map((l) => (
            <a
              key={l.url}
              href={l.url}
              target="_blank"
              rel="noreferrer"
              className="block truncate text-[11px] text-tier1 underline underline-offset-2"
            >
              {l.channel} — {l.url}
            </a>
          ))}
          {post.deliveries
            .filter((d) => !d.url)
            .map((d, i) => (
              <p key={`${d.channel}-${i}`} className="truncate text-[11px] text-muted-foreground">
                {d.channel} — {d.status === "sent" || d.status === "queued"
                  ? "sent, link not reported yet"
                  : (d.error ?? d.status)}
              </p>
            ))}
        </div>
      )}
    </div>
  );
}

/** Always-on engine that promotes and explains KnL Mall / KnL Technologies. */
function AwarenessEngine({
  channels,
  onChanged,
}: {
  channels: MarketingChannel[];
  onChanged: () => void;
}) {
  const qc = useQueryClient();
  const load = useServerFn(getAwarenessEngine);
  const { data } = useQuery({
    queryKey: ["awareness-engine"],
    queryFn: () => load() as Promise<AwarenessSettings>,
  });

  const [draft, setDraft] = useState<AwarenessSettings | null>(null);
  const s = draft ?? data ?? defaultAwareness;
  const set = (patch: Partial<AwarenessSettings>) => setDraft({ ...s, ...patch });

  const saveFn = useServerFn(saveAwarenessEngine);
  const runFn = useServerFn(runAwarenessNow);
  const refresh = () => {
    setDraft(null);
    void qc.invalidateQueries({ queryKey: ["awareness-engine"] });
    onChanged();
  };

  const saving = useMutation({
    mutationFn: () =>
      saveFn({
        data: {
          enabled: s.enabled,
          auto_publish: s.auto_publish,
          media_mode: s.media_mode,
          frequency_hours: s.frequency_hours,
          platform: s.platform,
          focus: s.focus as "mixed" | "mall" | "tech",
          style: s.style,
          notes: s.notes,
        },
      }) as Promise<{ ok: boolean; error: string | null }>,
    onSuccess: (r) =>
      r.ok ? (toast.success("Engine settings saved"), refresh()) : toast.error(r.error ?? "Save failed"),
  });

  const running = useMutation({
    mutationFn: (publish: boolean) =>
      runFn({ data: { publish } }) as Promise<{
        ok: boolean;
        error: string | null;
        detail: string;
        published: number;
      }>,
    onSuccess: (r) =>
      r.ok
        ? (toast.success(r.detail || "Awareness post created"), refresh())
        : toast.error(r.error ?? "The engine run failed"),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="panel space-y-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={label}>Awareness engine</p>
          <h2 className="text-sm font-semibold tracking-tight">
            Always-on content for KnL Mall &amp; KnL Technologies
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Writes promotional, educational and awareness posts about the platform itself — with an
            image or short video — and sends them to every connected page, including any page you
            connect later.
          </p>
        </div>
        <label className="flex items-center gap-2 border border-border px-3 py-2 text-xs">
          <input
            type="checkbox"
            checked={s.enabled}
            onChange={(e) => set({ enabled: e.target.checked })}
          />
          Engine on
        </label>
      </div>

      <label className="flex items-start gap-2 border border-border p-3">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={s.auto_publish}
          onChange={(e) => set({ auto_publish: e.target.checked })}
        />
        <span className="text-xs">
          Automatic processing
          <span className="mt-0.5 block text-[11px] text-muted-foreground">
            On: the engine creates and posts by itself on the schedule below. Off: it only drafts the
            post and leaves it for review above.
          </span>
        </span>
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field title="What to talk about">
          <select
            value={s.focus}
            onChange={(e) => set({ focus: e.target.value })}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {awarenessFocus.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
        <Field title="What it makes">
          <select
            value={s.media_mode}
            onChange={(e) => set({ media_mode: e.target.value as AwarenessSettings["media_mode"] })}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {awarenessMedia.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
        <Field title="How often">
          <select
            value={s.frequency_hours}
            onChange={(e) => set({ frequency_hours: Number(e.target.value) })}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {awarenessCadence.map((c) => (
              <option key={c.hours} value={c.hours}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field title="How it should read">
          <select
            value={s.style}
            onChange={(e) => set({ style: e.target.value })}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {awarenessStyles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>
        <Field title="Written for">
          <select
            value={s.platform}
            onChange={(e) => set({ platform: e.target.value })}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {socialPlatforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field title="Anything it should always mention (optional)">
        <Textarea
          rows={2}
          placeholder="Free shop pages this month, new merchant sign-ups, launch dates…"
          value={s.notes}
          onChange={(e) => set({ notes: e.target.value })}
        />
      </Field>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button size="sm" disabled={saving.isPending} onClick={() => saving.mutate()}>
          {saving.isPending ? "Saving…" : "Save engine"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={running.isPending}
          onClick={() => running.mutate(false)}
        >
          {running.isPending ? "Working…" : "Create one now"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={running.isPending || channels.length === 0}
          onClick={() => running.mutate(true)}
        >
          Create &amp; post now
        </Button>
        <span className="text-[11px] text-muted-foreground">
          {channels.length === 0
            ? "No pages connected yet — posts will wait until you connect one."
            : `Goes to all ${channels.length} connected page(s), plus any you add later.`}
          {s.enabled
            ? " The schedule is live — runs are checked every 30 minutes."
            : " Switch the engine on and save to start the schedule."}
        </span>
      </div>

      {(s.last_run_at || s.last_status) && (
        <p className="text-[11px] text-muted-foreground">
          Last run {s.last_run_at ? new Date(s.last_run_at).toLocaleString() : "—"} · {s.last_status ?? "—"}
          {s.last_error ? ` · ${s.last_error}` : ""} · {s.runs} total
        </p>
      )}

      <NextRunCountdown
        enabled={s.enabled}
        lastRunAt={s.last_run_at}
        frequencyHours={s.frequency_hours}
      />
    </section>
  );
}

/** Live countdown to the engine's next scheduled run. */
function NextRunCountdown({
  enabled,
  lastRunAt,
  frequencyHours,
}: {
  enabled: boolean;
  lastRunAt: string | null;
  frequencyHours: number;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!enabled) return null;

  if (!lastRunAt) {
    return (
      <p className="border border-border bg-muted/40 px-3 py-2 text-[11px]">
        Next run: <span className="font-medium text-tier1">on the next schedule check</span> — no run
        recorded yet.
      </p>
    );
  }

  const nextAt = new Date(lastRunAt).getTime() + frequencyHours * 3_600_000;
  const remaining = nextAt - now;

  if (remaining <= 0) {
    return (
      <p className="border border-border bg-muted/40 px-3 py-2 text-[11px]">
        Next run: <span className="font-medium text-tier1">due now</span> — picked up on the next
        schedule check (every 30 minutes).
      </p>
    );
  }

  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const text =
    hours > 0
      ? `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`
      : `${minutes}m ${String(seconds).padStart(2, "0")}s`;

  return (
    <p className="border border-border bg-muted/40 px-3 py-2 text-[11px]">
      Next run in <span className="font-medium tabular-nums text-tier1">{text}</span>
      <span className="text-muted-foreground">
        {" "}
        · at {new Date(nextAt).toLocaleTimeString()} on {new Date(nextAt).toLocaleDateString()}
      </span>
    </p>
  );
}

/** Write your own video from scratch: your words, your photo, your format. */
function CustomVideoStudio({ onCreated }: { onCreated: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [caption, setCaption] = useState("");
  const [reference, setReference] = useState("");
  const [refs, setRefs] = useState({ start: "", middle: "", end: "" });
  const [aspect, setAspect] = useState<"9:16" | "16:9">("9:16");
  const [seconds, setSeconds] = useState(8);
  const [status, setStatus] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  const create = useServerFn(createCustomVideo);
  const poll = useServerFn(checkMarketingVideo);

  const filming = useMutation({
    mutationFn: async () => {
      setVideoUrl(null);
      setStatus("Starting…");
      const started = (await create({
        data: {
          title: title.trim() || "Custom video",
          prompt: prompt.trim(),
          caption,
          aspect,
          seconds,
          reference,
          refs,
          platform: "instagram",
        },
      })) as { ok: boolean; error: string | null; id: string | null; job_id: string | null };
      if (!started.ok || !started.id || !started.job_id)
        throw new Error(started.error ?? "Could not start the video");
      onCreated(started.id);
      setStatus("Filming… this takes 1–3 minutes");
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 6000));
        const res = (await poll({ data: { id: started.id, job_id: started.job_id } })) as {
          status: string;
          url: string | null;
          error: string | null;
        };
        if (res.status === "completed" && res.url) return res.url;
        if (res.status === "failed") throw new Error(res.error ?? "The video failed");
      }
      throw new Error("The video is taking unusually long — check back shortly.");
    },
    onSuccess: (url) => {
      setStatus(null);
      setVideoUrl(url);
      toast.success("Video ready");
      onCreated("");
    },
    onError: (e) => {
      setStatus(null);
      toast.error((e as Error).message);
    },
  });

  const ready = prompt.trim().length >= 10 && !filming.isPending;

  return (
    <section className="panel space-y-3 p-4">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">Make your own video</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Describe the video yourself — exactly what should appear, the words on screen, the
          movement and the sound. Nothing is added automatically. It is saved as a post you can
          publish to your pages.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Field title="Name this video">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Friday flash sale clip"
          />
        </Field>
        <ImageField
          label="Photo to use (optional)"
          value={reference}
          onChange={setReference}
          previewClassName="h-16 w-16 object-cover"
        />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <ImageField label="Start image (opening frame)" value={refs.start} onChange={(v) => setRefs({ ...refs, start: v })} />
        <ImageField label="Middle image" value={refs.middle} onChange={(v) => setRefs({ ...refs, middle: v })} />
        <ImageField label="End image (final frame)" value={refs.end} onChange={(v) => setRefs({ ...refs, end: v })} />
      </div>

      <Field title="Describe the video">
        <Textarea
          rows={6}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            "A single continuous shot of the product turning slowly on a deep navy background. After 3 seconds the words \"Friday only — GHS 250\" slide in from the left in bold white type. Upbeat modern music, no voice."
          }
        />
        <p className="mt-1 text-[11px] text-muted-foreground">
          Put any on-screen wording in quotes. Say what you do NOT want too, e.g. &quot;no people,
          no text overlays&quot;.
        </p>
      </Field>

      <div className="grid gap-3 md:grid-cols-3">
        <Field title="Shape">
          <select
            value={aspect}
            onChange={(e) => setAspect(e.target.value as "9:16" | "16:9")}
            className="h-9 w-full border border-border bg-background px-2 text-xs"
          >
            <option value="9:16">Vertical — Reels, TikTok, Status</option>
            <option value="16:9">Wide — YouTube, Facebook feed</option>
          </select>
        </Field>
        <Field title="Length">
          <select
            value={seconds}
            onChange={(e) => setSeconds(Number(e.target.value))}
            className="h-9 w-full border border-border bg-background px-2 text-xs"
          >
            {[3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
              <option key={s} value={s}>
                {s} seconds
              </option>
            ))}
          </select>
        </Field>
        <Field title="Caption for the post (optional)">
          <Input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Text that goes with the video"
          />
        </Field>
      </div>

      <div className="flex items-center gap-3">
        <Button size="sm" disabled={!ready} onClick={() => filming.mutate()}>
          {filming.isPending ? "Filming…" : "Create video"}
        </Button>
        {status && <span className="text-[11px] text-muted-foreground">{status}</span>}
      </div>

      {videoUrl && <video src={videoUrl} controls className="mt-2 w-full max-w-sm" />}
    </section>
  );
}
