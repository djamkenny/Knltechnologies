import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadOwnMedia } from "@/lib/store-upload";
import { dailySequenceDates, type SequenceDraftItem, type SequenceItem, type SocialSequence } from "@/lib/social-sequences";
import { deleteSocialSequence, listSocialSequences, postNextSocialSequence, resolveSocialSequenceItem, saveSocialSequence, setSocialSequencePaused } from "@/lib/social-sequences.functions";

type Page = { id: string; account_label: string; platform: string; publish_mode: string; status: string };
const inp = "w-full rounded-md border border-shop-line bg-shop-surface px-3 py-2 text-sm";
const micro = "text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted";
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const statusText: Record<SequenceItem["status"], string> = { pending: "Waiting", posting: "Posting…", published: "Posted", needs_review: "Needs your check" };

/** Upload several photos or videos, put them in order and post one a day at a chosen time. */
export function SocialSequences({ channels }: { channels: Page[] }) {
  const qc = useQueryClient();
  const list = useServerFn(listSocialSequences), save = useServerFn(saveSocialSequence);
  const fileRef = useRef<HTMLInputElement>(null);
  const pages = channels.filter((c) => ["facebook", "instagram"].includes(c.platform) && c.publish_mode === "engine" && c.status === "connected");
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [items, setItems] = useState<SequenceDraftItem[]>([]);
  const [date, setDate] = useState(tomorrow);
  const [hour, setHour] = useState("09");
  const [busy, setBusy] = useState<"" | "upload" | "save">("");
  const [problem, setProblem] = useState("");
  const saved = useQuery({ queryKey: ["os-social-sequences"], queryFn: () => list(), retry: false });
  const dates = dailySequenceDates(new Date(`${date}T${hour}:00:00`).toISOString(), items.length);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy("upload"); setProblem("");
    const next: SequenceDraftItem[] = [];
    for (const f of Array.from(files).slice(0, 30 - items.length)) {
      const r = await uploadOwnMedia(f);
      if (r.error || !r.url) { toast.error(r.error ?? "Upload failed"); continue; }
      next.push({ file_name: f.name, media_url: r.url, media_kind: r.kind, caption: "" });
    }
    setItems((cur) => [...cur, ...next].slice(0, 30));
    if (fileRef.current) fileRef.current.value = "";
    setBusy("");
  }
  const move = (i: number, by: number) => setItems((cur) => { const n = [...cur]; const a = n[i], b = n[i + by]; if (!a || !b) return cur; n[i] = b; n[i + by] = a; return n; });

  async function submit() {
    const first = dates[0];
    const why = !name.trim() ? "Give the sequence a name." : !items.length ? "Upload at least one photo or video." : !picked.length ? "Choose at least one page to post to."
      : items.some((x) => !x.caption.trim()) ? "Write a caption for every item." : !first || new Date(first).getTime() <= Date.now() ? "Choose a start date and time in the future." : "";
    setProblem(why);
    if (why) return;
    setBusy("save");
    try {
      await save({ data: { name: name.trim(), channel_ids: picked, items: items.map((x, i) => ({ ...x, caption: x.caption.trim(), planned_at: dates[i] ?? first! })) } });
      toast.success("Sequence saved. The first item posts at the time you chose.");
      setName(""); setItems([]); setPicked([]);
      await qc.invalidateQueries({ queryKey: ["os-social-sequences"] });
    } catch (e) { setProblem(e instanceof Error ? e.message : "Could not save the sequence."); }
    setBusy("");
  }

  return (
    <section aria-label="Posting sequences" className="mt-6 min-w-0 rounded-xl border border-shop-line p-4">
      <h3 className="font-semibold">Posting sequences</h3>
      <p className="mt-1 text-xs text-shop-muted">Upload several photos or videos, put them in order and we post one each day at the time you choose. Each post uses 1 credit, refunded if nothing is posted.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block text-xs font-semibold sm:col-span-1">Sequence name<input className={`${inp} mt-1`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="December offers" /></label>
        <label className="block text-xs font-semibold">Start date<input type="date" className={`${inp} mt-1`} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="block text-xs font-semibold">Posting time<select className={`${inp} mt-1`} value={hour} onChange={(e) => setHour(e.target.value)}>{hours.map((h) => <option key={h} value={h}>{h}:00</option>)}</select></label>
      </div>

      <p className={`${micro} mt-4`}>Pages</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {!pages.length && <p className="text-xs text-shop-muted">Connect a Facebook or Instagram page above to use sequences.</p>}
        {pages.map((c) => { const on = picked.includes(c.id); return <button key={c.id} type="button" aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])} className={`rounded-md border px-2 py-1 text-xs ${on ? "border-shop-coral bg-shop-coral/15 font-semibold" : "border-shop-line"}`}>{c.account_label} · {c.platform}</button>; })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" multiple accept="image/*,video/*" aria-label="Upload photos or videos" className="sr-only" onChange={(e) => void add(e.target.files)} />
        <Button type="button" variant="outline" size="sm" disabled={!!busy || items.length >= 30} onClick={() => fileRef.current?.click()}>{busy === "upload" ? "Uploading…" : items.length ? "Add more" : "Upload photos or videos"}</Button>
        <span className="text-[11px] text-shop-muted">Up to 30 items, 50MB each. Posted from top to bottom.</span>
      </div>

      {items.length > 0 && <ol aria-label="Sequence order" className="mt-3 space-y-2">{items.map((x, i) => <li key={x.media_url} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 rounded-md border border-shop-line p-2.5">
        {x.media_kind === "image" ? <img src={x.media_url} alt="" className="size-16 rounded object-cover" /> : <video src={x.media_url} muted preload="metadata" className="size-16 rounded object-cover" />}
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold"><span className="tabular-nums">Day {i + 1}</span> · {dates[i] ? when(dates[i]!) : "—"} · <span className="font-normal text-shop-muted">{x.file_name}</span></p>
          <textarea aria-label={`Caption for ${x.file_name}`} rows={2} maxLength={5000} className={`${inp} mt-1`} placeholder="Write the caption for this post…" value={x.caption} onChange={(e) => setItems((cur) => cur.map((y, j) => (j === i ? { ...y, caption: e.target.value } : y)))} />
        </div>
        <div className="flex flex-col gap-1">
          <button type="button" aria-label={`Move ${x.file_name} up`} disabled={i === 0} className="rounded border border-shop-line p-1 disabled:opacity-30" onClick={() => move(i, -1)}><ArrowUp className="size-4" /></button>
          <button type="button" aria-label={`Move ${x.file_name} down`} disabled={i === items.length - 1} className="rounded border border-shop-line p-1 disabled:opacity-30" onClick={() => move(i, 1)}><ArrowDown className="size-4" /></button>
          <button type="button" aria-label={`Remove ${x.file_name}`} className="rounded border border-shop-line p-1" onClick={() => setItems((cur) => cur.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button>
        </div>
      </li>)}</ol>}

      {problem && <p role="alert" className="mt-3 text-sm text-destructive">{problem}</p>}
      <Button type="button" size="sm" className="mt-3 bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" disabled={!!busy} onClick={() => void submit()}>{busy === "save" ? "Saving…" : "Save sequence"}</Button>

      <p className={`${micro} mt-6`}>Saved sequences</p>
      {saved.isError ? <p className="mt-2 text-sm text-shop-muted">{saved.error instanceof Error ? saved.error.message : "Could not load your sequences."}</p>
        : !saved.data?.sequences.length ? <p className="mt-2 text-sm text-shop-muted">{saved.isLoading ? "Loading…" : "No sequences yet."}</p>
          : <ul className="mt-2 space-y-3">{saved.data.sequences.map((s) => <Saved key={s.id} s={s} />)}</ul>}
    </section>
  );
}

function Saved({ s }: { s: SocialSequence }) {
  const qc = useQueryClient();
  const pause = useServerFn(setSocialSequencePaused), postNext = useServerFn(postNextSocialSequence), resolve = useServerFn(resolveSocialSequenceItem), remove = useServerFn(deleteSocialSequence);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); toast.success(ok); } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong"); } await qc.invalidateQueries({ queryKey: ["os-social-sequences"] }); setBusy(false); };
  const done = s.items.filter((i) => i.status === "published").length;
  const next = s.items.find((i) => i.status !== "published");
  return <li aria-label={`Sequence ${s.name}`} className="rounded-md border border-shop-line p-3">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
      <div className="min-w-0"><p className="truncate font-semibold">{s.name}</p><p className="text-xs text-shop-muted"><span className="tabular-nums">{done} of {s.items.length}</span> posted · {!next ? "Finished" : s.status === "paused" ? "Paused" : next.status === "pending" ? `Next: ${when(next.planned_at)}` : statusText[next.status]}</p></div>
      <div className="flex flex-wrap justify-end gap-1.5">
        {next && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => pause({ data: { id: s.id, paused: s.status !== "paused" } }), s.status === "paused" ? "Sequence resumed" : "Sequence paused")}>{s.status === "paused" ? "Resume" : "Pause"}</Button>}
        {next?.status === "pending" && s.status === "ready" && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(async () => { const r = await postNext({ data: { id: s.id } }); if (!r.ok) throw new Error(r.error ?? "The post needs your check."); }, "Posted the next item")}>Post next now</Button>}
        <Button size="sm" variant="ghost" aria-label={`Delete sequence ${s.name}`} disabled={busy} onClick={() => { if (window.confirm(`Delete "${s.name}"? Items not yet posted will not go out.`)) void run(() => remove({ data: { id: s.id } }), "Sequence deleted"); }}><Trash2 className="size-4" /></Button>
      </div>
    </div>
    <ol className="mt-2 space-y-1">{s.items.map((i) => <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-t border-shop-line pt-1 text-xs">
      <span className="min-w-0 truncate"><span className="tabular-nums">{i.position + 1}.</span> {i.caption}</span>
      <span className="text-shop-muted">{i.status === "pending" ? when(i.planned_at) : statusText[i.status]}</span>
      {i.status === "needs_review" && <span className="col-span-2 rounded border border-shop-line bg-shop-soft p-2">
        <span className="block">{i.error ?? "We could not confirm this post."} Check your page, then tell us what happened. Nothing else is posted until you do.</span>
        <span className="mt-1.5 flex flex-wrap gap-1.5"><Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => resolve({ data: { id: i.id, action: "published" } }), "Marked as posted")}>It was posted</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => resolve({ data: { id: i.id, action: "retry" } }), "This item will be tried again")}>Try again</Button></span>
      </span>}
    </li>)}</ol>
  </li>;
}
