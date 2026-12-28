import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  addSender, addSenderDomain, deleteCampaign, deleteContact, generateEmailCopy, getDomainRecords,
  getEmailOverview, importContacts, previewAudienceSize, refreshCampaignStats, saveCampaign, sendCampaign,
} from "@/lib/email-marketing.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/admin/email")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Email marketing — KnL Admin" },
      { name: "description", content: "Write, schedule and track email campaigns for KnL Technology, KnL Mall and KNL Studio." },
      { property: "og:title", content: "Email marketing — KnL Admin" },
      { property: "og:description", content: "Email campaigns for KnL Technology, KnL Mall and KNL Studio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: EmailPage,
});

const BRANDS = { knl_tech: "KnL Technology", knl_mall: "KnL Mall", knl_studio: "KNL Studio" } as const;
type Brand = keyof typeof BRANDS;
const AUD = { clients: "Clients & partners", studio: "Studio users & applicants", newsletter: "Newsletter signups", import: "Imported contacts" } as const;
type Overview = Awaited<ReturnType<typeof getEmailOverview>>;
type Campaign = Overview["campaigns"][number];
const label = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground";
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString() : "—");

function EmailPage() {
  const qc = useQueryClient();
  const load = useServerFn(getEmailOverview);
  const { data, isLoading, error } = useQuery({ queryKey: ["email-overview"], queryFn: () => load() });
  const reload = () => qc.invalidateQueries({ queryKey: ["email-overview"] });
  const [editing, setEditing] = useState<Partial<Campaign> | null>(null);

  if (isLoading) return <p className="p-6 text-xs text-muted-foreground">Loading email marketing…</p>;
  if (error || !data) return <p className="p-6 text-xs text-destructive">{error instanceof Error ? error.message : "Could not load"}</p>;

  return (
    <div className="mx-auto max-w-[1300px] space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={label}>Content</p>
          <h1 className="text-lg font-semibold">Email marketing</h1>
          <p className="text-xs text-muted-foreground">Campaigns for KnL Technology, KnL Mall and KNL Studio, sent through Brevo.</p>
        </div>
        <Button size="sm" onClick={() => setEditing({ brand: "knl_mall", audiences: ["newsletter"] })}>New campaign</Button>
      </div>
      {data.brevoError && <p className="border border-destructive/40 p-3 text-xs text-destructive">{data.brevoError}</p>}

      {editing ? (
        <Composer initial={editing} senders={data.senders} onClose={() => { setEditing(null); reload(); }} />
      ) : (
        <Tabs defaultValue="campaigns">
          <TabsList>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger value="contacts">Contacts</TabsTrigger>
            <TabsTrigger value="sender">Sender setup</TabsTrigger>
          </TabsList>
          <TabsContent value="campaigns"><Campaigns rows={data.campaigns} onEdit={setEditing} reload={reload} /></TabsContent>
          <TabsContent value="contacts"><Contacts rows={data.contacts} reload={reload} /></TabsContent>
          <TabsContent value="sender"><Sender data={data} reload={reload} /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function Campaigns({ rows, onEdit, reload }: { rows: Campaign[]; onEdit: (c: Campaign) => void; reload: () => void }) {
  const refresh = useServerFn(refreshCampaignStats);
  const del = useServerFn(deleteCampaign);
  const [busy, setBusy] = useState(false);
  return (
    <div className="border border-border">
      <div className="flex items-center justify-between border-b border-border p-3">
        <span className={label}>{rows.length} campaigns</span>
        <Button size="sm" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await refresh(); reload(); } finally { setBusy(false); } }}>
          {busy ? "Refreshing…" : "Refresh results"}
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="border-b border-border text-left">{["Campaign", "Brand", "Status", "Send time", "Recipients", "Delivered", "Opened", "Clicked", "Unsub.", ""].map((h) => <th key={h} className={`${label} p-2 font-normal`}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((c) => {
              const s = (c.stats ?? {}) as Partial<Record<'delivered'|'opened'|'clicked'|'unsubscribed', number>>;
              const pct = (n?: number) => (c.recipients && n ? ` (${Math.round((n / c.recipients) * 100)}%)` : "");
              return (
                <tr key={c.id} className="border-b border-border/60">
                  <td className="p-2"><div className="font-medium">{c.name}</div><div className="text-muted-foreground">{c.subject || "No subject"}</div>{c.error && <div className="text-destructive">{c.error}</div>}</td>
                  <td className="p-2">{BRANDS[c.brand as Brand]}</td>
                  <td className="p-2 uppercase tracking-wider">{c.status}</td>
                  <td className="tabular p-2">{fmt(c.scheduled_at)}</td>
                  <td className="tabular p-2">{c.recipients}</td>
                  <td className="tabular p-2">{s.delivered ?? "—"}</td>
                  <td className="tabular p-2">{s.opened ?? "—"}{pct(s.opened)}</td>
                  <td className="tabular p-2">{s.clicked ?? "—"}{pct(s.clicked)}</td>
                  <td className="tabular p-2">{s.unsubscribed ?? "—"}</td>
                  <td className="space-x-1 whitespace-nowrap p-2 text-right">
                    {(c.status === "draft" || c.status === "failed") && <Button size="sm" variant="outline" onClick={() => onEdit(c)}>Edit</Button>}
                    <Button size="sm" variant="ghost" onClick={async () => { if (!confirm(c.status === "scheduled" ? "Cancel and delete this scheduled campaign?" : "Delete this campaign?")) return; await del({ data: { id: c.id } }); reload(); }}>Delete</Button>
                  </td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={10} className="p-6 text-center text-muted-foreground">No campaigns yet — create your first one.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Composer({ initial, senders, onClose }: { initial: Partial<Campaign>; senders: Overview["senders"]; onClose: () => void }) {
  const save = useServerFn(saveCampaign);
  const send = useServerFn(sendCampaign);
  const gen = useServerFn(generateEmailCopy);
  const size = useServerFn(previewAudienceSize);
  const [c, setC] = useState({
    id: initial.id, brand: (initial.brand ?? "knl_mall") as Brand, name: initial.name ?? "", subject: initial.subject ?? "",
    preheader: initial.preheader ?? "", body_html: initial.body_html ?? "", sender_email: initial.sender_email ?? (senders.find((s) => s.active && s.email === "enoch@knltechnologies.com") ?? senders.find((s) => s.active))?.email ?? null,
    audiences: (initial.audiences ?? []) as string[], scheduled_at: initial.scheduled_at ?? null,
  });
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const local = c.scheduled_at ? new Date(new Date(c.scheduled_at).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";

  const run = async (k: string, fn: () => Promise<void>) => { setBusy(k); try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } finally { setBusy(null); } };
  const persist = async () => { const r = await save({ data: c }); setC((x) => ({ ...x, id: r.id })); return r.id; };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3 border border-border p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><p className={label}>Brand</p>
            <select className="mt-1 h-9 w-full border border-input bg-background px-2 text-sm" value={c.brand} onChange={(e) => setC({ ...c, brand: e.target.value as Brand })}>
              {Object.entries(BRANDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
          <div><p className={label}>Sender address</p>
            <select className="mt-1 h-9 w-full border border-input bg-background px-2 text-sm" value={c.sender_email ?? ""} onChange={(e) => setC({ ...c, sender_email: e.target.value || null })}>
              <option value="">Choose…</option>
              {senders.filter((s) => s.active).map((s) => <option key={s.email} value={s.email}>{s.email}</option>)}
            </select></div>
        </div>
        <div><p className={label}>Campaign name (internal)</p><Input className="mt-1" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="October deals" /></div>

        <div className="space-y-2 border border-dashed border-border p-3">
          <p className={label}>Write with AI</p>
          <Textarea rows={3} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="e.g. Announce weekend deals on KnL Mall food stores, link to the mall, friendly tone" />
          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("ai", async () => { const r = await gen({ data: { brand: c.brand, brief } }); setC((x) => ({ ...x, ...r })); toast.success("Draft written — review before sending"); })}>
            {busy === "ai" ? "Writing…" : "Generate email"}
          </Button>
        </div>

        <div><p className={label}>Subject</p><Input className="mt-1" value={c.subject} onChange={(e) => setC({ ...c, subject: e.target.value })} /></div>
        <div><p className={label}>Preview text</p><Input className="mt-1" value={c.preheader} onChange={(e) => setC({ ...c, preheader: e.target.value })} /></div>
        <div><p className={label}>Body (HTML)</p><Textarea className="mt-1 font-mono text-xs" rows={10} value={c.body_html} onChange={(e) => setC({ ...c, body_html: e.target.value })} /></div>

        <div><p className={label}>Audience</p>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {Object.entries(AUD).map(([k, v]) => (
              <label key={k} className="flex items-center gap-2 text-xs">
                <Checkbox checked={c.audiences.includes(k)} onCheckedChange={(on) => { setCount(null); setC({ ...c, audiences: on ? [...c.audiences, k] : c.audiences.filter((a) => a !== k) }); }} />{v}
              </label>
            ))}
          </div>
          <button type="button" className="mt-1 text-[11px] underline text-muted-foreground" onClick={() => run("count", async () => setCount((await size({ data: { brand: c.brand, audiences: c.audiences } })).count))}>
            {count === null ? "Count recipients" : `${count} unique recipients`}
          </button>
        </div>
        <div><p className={label}>Send time (leave empty to send as soon as possible)</p>
          <Input type="datetime-local" className="mt-1" value={local} onChange={(e) => setC({ ...c, scheduled_at: e.target.value ? new Date(e.target.value).toISOString() : null })} />
          <p className="mt-1 text-[11px] text-muted-foreground">Brevo needs about 10 minutes to load contacts, so the earliest send is 10 minutes from now.</p>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("save", async () => { await persist(); toast.success("Draft saved"); })}>{busy === "save" ? "Saving…" : "Save draft"}</Button>
          <Button size="sm" disabled={!!busy} onClick={() => run("send", async () => {
            if (!confirm("Schedule this campaign for sending? It can't be edited afterwards.")) return;
            const id = await persist();
            const r = await send({ data: { id } });
            toast.success(`Scheduled to ${r.recipients} recipients for ${fmt(r.scheduled_at)}`);
            onClose();
          })}>{busy === "send" ? "Scheduling…" : c.scheduled_at ? "Schedule" : "Send"}</Button>
          <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
        </div>
      </div>
      <div className="border border-border">
        <p className={`${label} border-b border-border p-3`}>Preview</p>
        <div className="p-3 text-xs"><b>{c.subject || "Subject"}</b><div className="text-muted-foreground">{c.preheader}</div></div>
        <iframe title="Email preview" sandbox="" className="h-[640px] w-full bg-background" srcDoc={`<div style="font-family:Arial,sans-serif;max-width:600px;margin:16px auto;padding:0 12px;color:#1f2937;background:#fff"><div style="font-weight:bold;font-size:18px;border-top:4px solid #0f766e;padding-top:16px">${BRANDS[c.brand]}</div>${c.body_html}<hr/><small style="color:#6b7280">Unsubscribe link is added automatically.</small></div>`} />
      </div>
    </div>
  );
}

function Contacts({ rows, reload }: { rows: Overview["contacts"]; reload: () => void }) {
  const imp = useServerFn(importContacts);
  const del = useServerFn(deleteContact);
  const [brand, setBrand] = useState<Brand>("knl_mall");
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<"all" | Brand>("all");
  const shown = useMemo(() => rows.filter((r) => filter === "all" || r.brand === filter), [rows, filter]);
  const parse = (t: string) => t.split(/\r?\n/).map((l) => l.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, ""))).map((p) => {
    const email = p.find((x) => x.includes("@")) ?? "";
    return { email, name: p.find((x) => x && !x.includes("@")) };
  }).filter((r) => r.email);
  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <div className="space-y-2 border border-border p-4">
        <p className={label}>Import contacts</p>
        <p className="text-[11px] text-muted-foreground">Only import people who agreed to receive emails. Paste or upload a CSV with email and name columns.</p>
        <select className="h-9 w-full border border-input bg-background px-2 text-sm" value={brand} onChange={(e) => setBrand(e.target.value as Brand)}>
          {Object.entries(BRANDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <Input type="file" accept=".csv,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} />
        <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"ama@example.com, Ama Mensah\nkofi@example.com, Kofi"} />
        <Button size="sm" onClick={async () => { try { const r = await imp({ data: { brand, rows: parse(text) } }); toast.success(`${r.added} contacts imported`); setText(""); reload(); } catch (e) { toast.error(e instanceof Error ? e.message : "Import failed"); } }}>Import</Button>
        <p className="text-[11px] text-muted-foreground">Clients and Studio users are included automatically when you pick those audiences.</p>
      </div>
      <div className="border border-border">
        <div className="flex flex-wrap gap-1 border-b border-border p-2">
          {(["all", ...Object.keys(BRANDS)] as const).map((k) => (
            <Button key={k} size="sm" variant={filter === k ? "secondary" : "ghost"} onClick={() => setFilter(k as typeof filter)}>
              {k === "all" ? "All" : BRANDS[k as Brand]} ({k === "all" ? rows.length : rows.filter((r) => r.brand === k).length})
            </Button>
          ))}
        </div>
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full text-xs">
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-b border-border/60">
                  <td className="p-2">{r.email}</td><td className="p-2">{r.name}</td>
                  <td className="p-2 text-muted-foreground">{BRANDS[r.brand as Brand]} · {r.source}</td>
                  <td className="p-2 text-right"><Button size="sm" variant="ghost" onClick={async () => { await del({ data: { id: r.id } }); reload(); }}>Remove</Button></td>
                </tr>
              ))}
              {!shown.length && <tr><td className="p-6 text-center text-muted-foreground">No contacts yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Sender({ data, reload }: { data: Overview; reload: () => void }) {
  const addDomain = useServerFn(addSenderDomain);
  const check = useServerFn(getDomainRecords);
  const addS = useServerFn(addSender);
  const [domain, setDomain] = useState("knltechnologies.com");
  const [records, setRecords] = useState<{ type: string; host_name: string; value: string; status: boolean }[] | null>(null);
  const [email, setEmail] = useState("enoch@knltechnologies.com");
  const [name, setName] = useState("KnL");
  const go = async (fn: () => Promise<void>) => { try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3 border border-border p-4">
        <p className={label}>1 · Approve your domain</p>
        <p className="text-[11px] text-muted-foreground">Add the records below at your domain provider so emails from your domain reach inboxes. Your existing app emails are not affected.</p>
        <div className="flex gap-2"><Input value={domain} onChange={(e) => setDomain(e.target.value)} />
          <Button size="sm" onClick={() => go(async () => setRecords((await addDomain({ data: { domain } })).records))}>Get records</Button>
          <Button size="sm" variant="outline" onClick={() => go(async () => { const r = await check({ data: { domain } }); setRecords(r.records); toast[r.authenticated ? "success" : "message"](r.authenticated ? "Domain approved" : "Not approved yet — records can take a few hours"); reload(); })}>Check</Button></div>
        {records && (
          <div className="overflow-x-auto"><table className="w-full text-[11px]"><tbody>
            {records.map((r, i) => (
              <tr key={i} className="border-b border-border/60 align-top">
                <td className="p-1 font-semibold">{r.type}</td><td className="break-all p-1">{r.host_name || "@"}</td>
                <td className="break-all p-1 font-mono">{r.value}</td><td className="p-1">{r.status ? "✓" : "pending"}</td>
              </tr>
            ))}
          </tbody></table></div>
        )}
        <div className="space-y-1 pt-2">
          {data.domains.map((d) => <p key={d.domain_name} className="text-xs">{d.domain_name} — {d.authenticated ? "approved" : "waiting for records"}</p>)}
        </div>
      </div>
      <div className="space-y-3 border border-border p-4">
        <p className={label}>2 · Sender addresses</p>
        <div className="flex flex-wrap gap-2"><Input className="flex-1" value={email} onChange={(e) => setEmail(e.target.value)} /><Input className="w-32" value={name} onChange={(e) => setName(e.target.value)} />
          <Button size="sm" onClick={() => go(async () => { await addS({ data: { email, name } }); toast.success("Sender added"); reload(); })}>Add</Button></div>
        {data.senders.map((s) => <p key={s.email} className="text-xs">{s.email} — {s.active ? "ready" : "waiting for approval"}</p>)}
      </div>
    </div>
  );
}
