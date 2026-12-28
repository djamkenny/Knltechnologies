import { useMemo, useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BrandKit } from "@/components/oasis/brand-kit";
import { SocialComposer } from "@/components/oasis/social-composer";
import { TimelineDialog } from "@/components/oasis/content-drafts";
import { PublishBar, SocialChannels } from "@/components/oasis/social-channels";
import {
  listSocialChannels,
  publishPost,
} from "@/lib/social-channels.functions";
import type { SocialChannel, SocialPublication } from "@/lib/social-channels";
import { submitContentBrief, type ContentItem } from "@/lib/content.functions";

import {
  deletePost,
  getSocialStudio,
  regenerateSocialPost,
  requestCredits,
  savePost,
  type SocialPost,
} from "@/lib/social.functions";
import {
  creditPacks,
  freeLeft,
  platformLabel,
  socialPlatforms,
  totalLeft,
} from "@/lib/social";
import { formatMoney } from "@/lib/plans";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/content")({
  head: () => ({
    meta: [
      { title: "Social studio — KnL Engine" },
      {
        name: "description",
        content:
          "Brief an AI agent with your brand kit and generate on-brand social media posts for Instagram, Facebook, LinkedIn, X, TikTok and WhatsApp.",
      },
      { property: "og:title", content: "Social studio — KnL Engine" },
      {
        property: "og:description",
        content: "AI-written, brand-accurate social posts — 10 free, then credits.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async () => {
    const empty = {
      partner_id: null,
      brand: null,
      credits: { free_allowance: 10, free_used: 0, credits_balance: 0 },
      orders: [],
      posts: [],
    };
    const [studio, wired] = await Promise.all([
      getSocialStudio().catch(() => empty),
      listSocialChannels().catch(
        () => ({ channels: [], publications: [] }) as {
          channels: SocialChannel[];
          publications: SocialPublication[];
        },
      ),
    ]);
    return { ...studio, channels: wired.channels, publications: wired.publications };
  },
  component: SocialStudioPage,
});

type Tab = "compose" | "posts" | "channels" | "brand" | "credits";


function SocialStudioPage() {
  const studio = Route.useLoaderData();
  const router = useRouter();
  const refresh = () => void router.invalidate();

  const [tab, setTab] = useState<Tab>("compose");
  const [platformFilter, setPlatformFilter] = useState("all");

  const remaining = totalLeft(studio.credits);
  const posts = useMemo(
    () =>
      platformFilter === "all"
        ? studio.posts
        : studio.posts.filter((p) => p.channel === platformFilter),
    [studio.posts, platformFilter],
  );

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Module 02
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Social studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            AI agents write your social posts from your brand kit — you brief, review and approve.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="border border-border px-3 py-2 text-right">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Posts left
            </p>
            <p className="tabular text-lg font-semibold">{remaining}</p>
            <p className="tabular text-[10px] text-muted-foreground">
              {freeLeft(studio.credits)} free · {studio.credits.credits_balance} credits
            </p>
          </div>
          <Button variant="outline" onClick={() => setTab("credits")}>
            Buy credits
          </Button>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-1 border-b border-border">
        {(
          [
            ["compose", "Compose"],
            ["posts", `Posts (${studio.posts.length})`],
            ["channels", `Channels (${studio.channels.length})`],
            ["brand", "Brand kit"],

            ["credits", "Credits"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-[11px] uppercase tracking-[0.14em]",
              tab === id
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "compose" && (
        <SocialComposer
          brand={studio.brand}
          remaining={remaining}
          onGenerated={() => {
            refresh();
          }}
          onNeedCredits={() => setTab("credits")}
          onEditBrand={() => setTab("brand")}
        />
      )}

      {tab === "brand" && <BrandKit brand={studio.brand} onSaved={refresh} />}

      {tab === "posts" && (
        <PostsView
          posts={posts}
          channels={studio.channels}
          platformFilter={platformFilter}
          onFilter={setPlatformFilter}
          onRefresh={refresh}
          onConnect={() => setTab("channels")}
        />
      )}

      {tab === "channels" && (
        <SocialChannels
          channels={studio.channels}
          publications={studio.publications}
          onRefresh={refresh}
        />
      )}


      {tab === "credits" && (
        <CreditsView credits={studio.credits} orders={studio.orders} onRefresh={refresh} />
      )}
    </div>
  );
}

/* ── Posts ─────────────────────────────────────────────────────── */

function PostsView({
  posts,
  channels,
  platformFilter,
  onFilter,
  onRefresh,
  onConnect,
}: {
  posts: SocialPost[];
  channels: SocialChannel[];
  platformFilter: string;
  onFilter: (v: string) => void;
  onRefresh: () => void;
  onConnect: () => void;
}) {
  const save = useServerFn(savePost);
  const regenerate = useServerFn(regenerateSocialPost);
  const remove = useServerFn(deletePost);
  const dispatchBrief = useServerFn(submitContentBrief);
  const publish = useServerFn(publishPost);


  const [openId, setOpenId] = useState<string | null>(null);
  const [bodies, setBodies] = useState<Record<string, string>>({});
  const [tweaks, setTweaks] = useState<Record<string, string>>({});
  const [channelEdits, setChannelEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [timelineItem, setTimelineItem] = useState<ContentItem | null>(null);

  const bodyOf = (p: SocialPost) => bodies[p.id] ?? p.body ?? "";
  const channelOf = (p: SocialPost) => channelEdits[p.id] ?? p.channel;

  const act = async (id: string, fn: () => Promise<{ ok: boolean; error?: string | null }>) => {
    setBusy(id);
    try {
      const res = await fn();
      if (!res.ok) toast.error(res.error ?? "Something went wrong");
      else onRefresh();
      return res;
    } finally {
      setBusy(null);
    }
  };

  if (posts.length === 0) {
    return (
      <div className="panel mt-4 p-8 text-center text-sm text-muted-foreground">
        No posts yet. Brief the agent on the Compose tab.
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <TimelineDialog item={timelineItem} onClose={() => setTimelineItem(null)} />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Platform
        </span>
        <select
          value={platformFilter}
          onChange={(e) => onFilter(e.target.value)}
          className="border border-border bg-background px-2 py-1.5 text-xs"
        >
          <option value="all">All</option>
          {socialPlatforms.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {posts.map((post) => {
        const open = openId === post.id;
        const approved = !!post.approved_at;
        return (
          <article key={post.id} className="panel p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium">{post.title}</h3>
                <p className="tabular mt-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {platformLabel(channelOf(post))} · {post.spec?.["post_format"] ?? "single"} ·{" "}
                  {new Date(post.created_at).toLocaleDateString()}
                  {post.scheduled_for ? ` · for ${post.scheduled_for}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    Publish to
                  </span>
                  <select
                    value={channelOf(post)}
                    onChange={(e) => setChannelEdits({ ...channelEdits, [post.id]: e.target.value })}
                    className="border border-border bg-background px-2 py-1.5 text-xs"
                  >
                    {socialPlatforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  {channelOf(post) !== post.channel && (
                    <span className="text-[10px] text-amber-600">
                      unsaved — Save changes or Approve to apply
                    </span>
                  )}
                </div>
              </div>
              <span
                className={cn(
                  "tabular border px-2 py-1 text-[10px] uppercase tracking-[0.14em]",
                  approved
                    ? "border-emerald-500/50 text-emerald-600"
                    : "border-border text-muted-foreground",
                )}
              >
                {approved ? "Approved" : "In review"}
              </span>
            </div>

            {open ? (
              <>
                <Textarea
                  className="mt-3 text-[13px]"
                  rows={12}
                  value={bodyOf(post)}
                  onChange={(e) => setBodies({ ...bodies, [post.id]: e.target.value })}
                />
              </>
            ) : (
              <p className="mt-3 whitespace-pre-wrap text-[13px]">{post.body}</p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setOpenId(open ? null : post.id)}>
                {open ? "Close editor" : "Edit"}
              </Button>
              {open && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy === post.id}
                  onClick={() =>
                    void act(post.id, () =>
                      save({ data: { id: post.id, body: bodyOf(post), channel: channelOf(post), approve: false, scheduled_for: null } }) as Promise<{ ok: boolean; error: string | null }>,
                    )
                  }
                >
                  Save changes
                </Button>
              )}
              <Button
                size="sm"
                disabled={busy === post.id || approved}
                onClick={() =>
                  void act(post.id, () =>
                    save({ data: { id: post.id, body: bodyOf(post), channel: channelOf(post), approve: true, scheduled_for: null } }) as Promise<{ ok: boolean; error: string | null }>,
                  )
                }
              >
                {approved ? "Approved" : "Approve"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy === post.id}
                onClick={() =>
                  void act(post.id, () =>
                    dispatchBrief({ data: { id: post.id } }) as Promise<{ ok: boolean; error: string | null }>,
                  )
                }
              >
                Send to automation engine
              </Button>
              <button
                onClick={() => setTimelineItem(post as unknown as ContentItem)}
                className="text-[11px] text-muted-foreground underline-offset-2 hover:underline"
              >
                Timeline
              </button>
              <button
                onClick={() => {
                  if (window.confirm(`Delete "${post.title}"?`))
                    void act(post.id, () => remove({ data: { id: post.id } }) as Promise<{ ok: boolean; error: string | null }>);
                }}
                className="ml-auto text-[11px] text-muted-foreground hover:text-destructive"
              >
                Delete
              </button>
            </div>

            {approved &&
              (channels.filter((c) => c.platform === channelOf(post)).length > 0 ? (
                <PublishBar
                  channels={channels.filter((c) => c.platform === channelOf(post))}
                  disabled={busy === post.id}
                  onPublish={(ids) =>
                    void act(post.id, async () => {
                      const res = (await publish({
                        data: { id: post.id, channel_ids: ids },
                      })) as { ok: boolean; error: string | null; sent?: number };
                      if (res.ok) toast.success(`Sent to ${res.sent ?? ids.length} page(s)`);
                      return res;
                    })
                  }
                />
              ) : (
                <p className="mt-3 border-t border-border pt-3 text-[11px] text-muted-foreground">
                  No {platformLabel(channelOf(post))} page connected yet.{" "}
                  <button className="underline underline-offset-2" onClick={onConnect}>
                    Connect one
                  </button>{" "}
                  to publish straight from here.
                </p>
              ))}



            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <Input
                className="max-w-md"
                placeholder="Rewrite instruction — e.g. shorter, more urgency, lead with the price"
                value={tweaks[post.id] ?? ""}
                onChange={(e) => setTweaks({ ...tweaks, [post.id]: e.target.value })}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={busy === post.id}
                onClick={() =>
                  void act(post.id, () =>
                    regenerate({ data: { id: post.id, tweak: tweaks[post.id] ?? "" } }) as Promise<{ ok: boolean; error: string | null }>,
                  )
                }
              >
                {busy === post.id ? "Rewriting…" : "Rewrite (1 credit)"}
              </Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/* ── Credits ───────────────────────────────────────────────────── */

function CreditsView({
  credits,
  orders,
  onRefresh,
}: {
  credits: { free_allowance: number; free_used: number; credits_balance: number };
  orders: {
    id: string;
    created_at: string;
    pack: string;
    credits: number;
    amount: number;
    currency: string;
    status: string;
  }[];
  onRefresh: () => void;
}) {
  const request = useServerFn(requestCredits);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState("");

  const buy = async (pack: string) => {
    setBusy(pack);
    try {
      const res = (await request({ data: { pack, notes } })) as {
        ok: boolean;
        error: string | null;
      };
      if (!res.ok) toast.error(res.error ?? "Could not send the request");
      else {
        toast.success("Credit request sent — KnL will confirm payment and top you up.");
        setNotes("");
        onRefresh();
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-4 flex flex-col gap-4">
      <section className="panel p-5">
        <h2 className="text-sm font-semibold tracking-tight">Your generation balance</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            ["Free posts used", `${credits.free_used} / ${credits.free_allowance}`],
            ["Paid credits", String(credits.credits_balance)],
            [
              "Total posts left",
              String(
                Math.max(0, credits.free_allowance - credits.free_used) + credits.credits_balance,
              ),
            ],
          ].map(([label, value]) => (
            <div key={label} className="border border-border p-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {label}
              </p>
              <p className="tabular mt-1 text-xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">
          Every account gets {credits.free_allowance} free AI posts. After that, one credit is spent
          per generation or rewrite.
        </p>
      </section>

      <section className="panel p-5">
        <h2 className="text-sm font-semibold tracking-tight">Credit packs</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {creditPacks.map((p) => (
            <div key={p.id} className="flex flex-col border border-border p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {p.label}
              </p>
              <p className="tabular mt-1 text-2xl font-semibold">{p.credits}</p>
              <p className="text-[11px] text-muted-foreground">posts</p>
              <p className="tabular mt-3 text-sm font-medium">{formatMoney(p.priceGhs, "GHS")}</p>
              <p className="text-[11px] text-muted-foreground">{p.note}</p>
              <Button
                className="mt-3"
                size="sm"
                disabled={busy === p.id}
                onClick={() => void buy(p.id)}
              >
                {busy === p.id ? "Sending…" : "Request this pack"}
              </Button>
            </div>
          ))}
        </div>
        <Input
          className="mt-3"
          placeholder="Note for KnL (payment method, reference…)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </section>

      <section className="panel p-5">
        <h2 className="text-sm font-semibold tracking-tight">Your credit requests</h2>
        {orders.length === 0 ? (
          <p className="mt-3 text-[11px] text-muted-foreground">No requests yet.</p>
        ) : (
          <table className="mt-3 w-full text-left text-[12px]">
            <thead>
              <tr className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                <th className="py-2">Date</th>
                <th>Pack</th>
                <th>Credits</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-t border-border">
                  <td className="tabular py-2">{new Date(o.created_at).toLocaleDateString()}</td>
                  <td>{o.pack}</td>
                  <td className="tabular">{o.credits}</td>
                  <td className="tabular">{formatMoney(Number(o.amount), o.currency)}</td>
                  <td
                    className={cn(
                      "tabular uppercase tracking-[0.12em]",
                      o.status === "paid" ? "text-emerald-600" : "text-amber-600",
                    )}
                  >
                    {o.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
