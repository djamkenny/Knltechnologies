import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  getAffiliateEngine,
  runAffiliateNow,
  saveAffiliateEngine,
  updateQueueItem,
} from "@/lib/affiliate-engine.functions";
import { affiliateFormats, platformLabelFor } from "@/lib/affiliate-labels";

export const Route = createFileRoute("/admin/affiliate-engine")({
  loader: () => getAffiliateEngine(),
  head: () => ({
    meta: [
      { title: "Affiliate autopilot — KnL Admin" },
      { name: "description", content: "Plan, review and publish affiliate posts across every connected social account." },
      { property: "og:title", content: "Affiliate autopilot — KnL Admin" },
      { property: "og:description", content: "Plan, review and publish affiliate posts across every connected social account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  errorComponent: () => (
    <div className="p-8 text-sm text-muted-foreground">
      The affiliate autopilot needs an admin session. Sign in as an admin and reload.
    </div>
  ),
  component: EnginePage,
});

const input =
  "w-full rounded-[2px] border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary";
const label = "block text-[10px] uppercase tracking-[0.16em] text-muted-foreground";

const cadence = [
  { value: 1, label: "Every hour" },
  { value: 3, label: "Every 3 hours" },
  { value: 6, label: "Every 6 hours" },
  { value: 12, label: "Twice a day" },
  { value: 24, label: "Once a day" },
  { value: 72, label: "Every 3 days" },
];

function EnginePage() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const save = useServerFn(saveAffiliateEngine);
  const runNow = useServerFn(runAffiliateNow);
  const update = useServerFn(updateQueueItem);

  const [form, setForm] = useState({
    enabled: data.settings.enabled,
    auto_publish: data.settings.auto_publish,
    posts_per_run: data.settings.posts_per_run,
    frequency_hours: data.settings.frequency_hours,
    media_mode: data.settings.media_mode,
    programs: data.settings.programs,
    channels: data.settings.channels,
    formats: data.settings.formats,
    notes: data.settings.notes,
  });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>, message: string) {
    setBusy(true);
    setNote(null);
    try {
      const result: any = await fn();
      setNote(result?.error ? String(result.error) : message);
      await router.invalidate();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const toggle = (key: "programs" | "channels" | "formats", id: string) =>
    setForm((f) => ({
      ...f,
      [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id],
    }));

  return (
    <div className="space-y-8 p-6">
      <header className="space-y-1">
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Affiliate autopilot</p>
        <h1 className="text-lg font-semibold tracking-tight">Write and post promotions on a schedule</h1>
        {data.settings.last_status ? (
          <p className="text-xs text-muted-foreground">Last round: {data.settings.last_status}</p>
        ) : null}
      </header>

      {note ? <p className="border border-border bg-muted/40 px-3 py-2 text-xs">{note}</p> : null}

      <section className="grid gap-4 border border-border p-4 md:grid-cols-2">
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
            Autopilot on
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.auto_publish}
              onChange={(e) => setForm({ ...form, auto_publish: e.target.checked })} />
            Post automatically (off = everything waits for your approval)
          </label>
          <div>
            <span className={label}>How often</span>
            <select className={input} value={form.frequency_hours}
              onChange={(e) => setForm({ ...form, frequency_hours: Number(e.target.value) })}>
              {cadence.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>Posts per round</span>
            <input className={input} type="number" min={1} max={12} value={form.posts_per_run}
              onChange={(e) => setForm({ ...form, posts_per_run: Number(e.target.value) })} />
          </div>
          <div>
            <span className={label}>Media</span>
            <select className={input} value={form.media_mode}
              onChange={(e) => setForm({ ...form, media_mode: e.target.value as typeof form.media_mode })}>
              <option value="text">Text only</option>
              <option value="image">Text + image</option>
              <option value="all">Text + image + video</option>
            </select>
          </div>
          <div>
            <span className={label}>Extra brief for the writer</span>
            <textarea className={`${input} h-20`} value={form.notes} maxLength={1000}
              onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <span className={label}>Programs to promote (none = all active)</span>
            <div className="mt-1 flex flex-wrap gap-2">
              {data.programs.map((p) => (
                <button key={p.id} type="button"
                  onClick={() => toggle("programs", p.id)}
                  className={`border px-2 py-1 text-xs ${form.programs.includes(p.id) ? "border-primary bg-muted" : "border-border text-muted-foreground"}`}>
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={label}>Accounts to post from (none = all connected)</span>
            <div className="mt-1 flex flex-wrap gap-2">
              {data.channels.map((c) => (
                <button key={c.id} type="button"
                  onClick={() => toggle("channels", c.id)}
                  className={`border px-2 py-1 text-xs ${form.channels.includes(c.id) ? "border-primary bg-muted" : "border-border text-muted-foreground"}`}>
                  {c.account_label} · {platformLabelFor(c.platform)}
                </button>
              ))}
              {!data.channels.length ? (
                <span className="text-xs text-muted-foreground">No pages connected yet.</span>
              ) : null}
            </div>
          </div>
          <div>
            <span className={label}>Angles to rotate (none = all)</span>
            <div className="mt-1 flex flex-wrap gap-2">
              {affiliateFormats.map((f) => (
                <button key={f.id} type="button"
                  onClick={() => toggle("formats", f.id)}
                  className={`border px-2 py-1 text-xs ${form.formats.includes(f.id) ? "border-primary bg-muted" : "border-border text-muted-foreground"}`}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-2 md:col-span-2">
          <Button size="sm" disabled={busy}
            onClick={() => void run(() => save({ data: form }), "Settings saved.")}>
            Save settings
          </Button>
          <Button size="sm" variant="outline" disabled={busy}
            onClick={() => void run(() => runNow(), "A new round of posts was written.")}>
            Write a round now
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight">Queue</h2>
        <ul className="space-y-2">
          {data.queue.map((item) => (
            <li key={item.id} className="border border-border p-3">
              <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                <span>{platformLabelFor(item.platform)}</span>
                <span>· {item.account_ref}</span>
                <span>· {item.program_name}</span>
                <span>· {item.status}</span>
                <span>· {new Date(item.scheduled_at).toLocaleString()}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-xs text-foreground">{item.body}</p>
              {item.tracking_url ? (
                <p className="mt-1 font-mono text-[10px] text-muted-foreground">{item.tracking_url}</p>
              ) : null}
              {item.error ? <p className="mt-1 text-[11px] text-destructive">{item.error}</p> : null}
              {item.external_url ? (
                <a href={item.external_url} target="_blank" rel="noopener noreferrer"
                  className="mt-1 block text-[11px] underline">View the live post</a>
              ) : null}
              {item.status === "review" || item.status === "scheduled" ? (
                <div className="mt-2 flex gap-2">
                  {item.status === "review" ? (
                    <Button size="sm" variant="outline" disabled={busy}
                      onClick={() => void run(() => update({ data: { id: item.id, action: "approve" } }), "Approved.")}>
                      Approve
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" disabled={busy}
                    onClick={() => void run(() => update({ data: { id: item.id, action: "post_now" } }), "Sent.")}>
                    Post now
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy}
                    onClick={() => void run(() => update({ data: { id: item.id, action: "reject" } }), "Removed.")}>
                    Reject
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
          {!data.queue.length ? (
            <li className="border border-border p-4 text-xs text-muted-foreground">
              Nothing queued yet — save your settings and press “Write a round now”.
            </li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
