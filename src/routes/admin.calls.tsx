import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { listVoiceCalls, refreshVoiceCalls, startVoiceCall } from "@/lib/voice-calls.functions";
import { CALL_PURPOSES, type CallPurpose } from "@/lib/voice-calls";

export const Route = createFileRoute("/admin/calls")({
  head: () => ({
    meta: [
      { title: "Voice calls · KnL admin" },
      { name: "description", content: "Let the KnL voice agent call clients and users to sell and give updates." },
      { property: "og:title", content: "Voice calls · KnL admin" },
      { property: "og:description", content: "Let the KnL voice agent call clients and users to sell and give updates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CallsPage,
});

const sel = "h-9 w-full border border-input bg-background px-2 text-sm";

function CallsPage() {
  const qc = useQueryClient();
  const list = useServerFn(listVoiceCalls);
  const start = useServerFn(startVoiceCall);
  const refresh = useServerFn(refreshVoiceCalls);
  const { data } = useQuery({ queryKey: ["voice-calls"], queryFn: () => list() });
  const [f, setF] = useState({ partner_id: "", store_id: "", contact_name: "", phone: "", purpose: "sell_services" as CallPurpose, notes: "" });
  const [busy, setBusy] = useState(false);

  const call = async () => {
    setBusy(true);
    try {
      await start({ data: { ...f, partner_id: f.partner_id || null, store_id: f.store_id || null } });
      toast.success(`Calling ${f.contact_name}…`);
      qc.invalidateQueries({ queryKey: ["voice-calls"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Call failed"); }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Voice agent</p>
        <h1 className="text-xl font-semibold">Make a call</h1>
        {data && !data.ready ? <p className="mt-1 text-xs text-destructive">Calling needs your Vapi phone number before it can dial.</p> : null}
      </div>

      <section className="grid gap-3 border p-4 md:grid-cols-2">
        <label className="space-y-1 text-xs">Reason for the call
          <select className={sel} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value as CallPurpose })}>
            {Object.entries(CALL_PURPOSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs">Client account (optional)
          <select className={sel} value={f.partner_id} onChange={(e) => {
            const p = data?.partners.find((x) => x.id === e.target.value);
            setF({ ...f, partner_id: e.target.value, contact_name: f.contact_name || p?.contact_name || p?.name || "" });
          }}>
            <option value="">—</option>
            {data?.partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs">Store to talk about (optional)
          <select className={sel} value={f.store_id} onChange={(e) => {
            const s = data?.stores.find((x) => x.id === e.target.value);
            setF({ ...f, store_id: e.target.value, phone: f.phone || s?.whatsapp_number || "" });
          }}>
            <option value="">—</option>
            {data?.stores.map((s) => <option key={s.id} value={s.id}>{s.display_name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs">Person's name
          <Input value={f.contact_name} onChange={(e) => setF({ ...f, contact_name: e.target.value })} />
        </label>
        <label className="space-y-1 text-xs">Phone number
          <Input value={f.phone} placeholder="059 000 0000" onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </label>
        <label className="space-y-1 text-xs md:col-span-2">Extra instructions for the agent (optional)
          <Textarea rows={3} value={f.notes} placeholder="e.g. Offer 10% off this week" onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </label>
        <div className="md:col-span-2">
          <Button disabled={busy || !f.contact_name || !f.phone} onClick={call}>{busy ? "Dialling…" : "Start call"}</Button>
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent calls</h2>
          <Button size="sm" variant="outline" onClick={async () => { await refresh(); qc.invalidateQueries({ queryKey: ["voice-calls"] }); }}>Refresh</Button>
        </div>
        <div className="overflow-x-auto border">
          <table className="w-full text-xs">
            <thead className="text-left uppercase text-muted-foreground"><tr><th className="p-2">When</th><th className="p-2">Who</th><th className="p-2">Reason</th><th className="p-2">Status</th><th className="p-2">Summary</th></tr></thead>
            <tbody>
              {data?.calls.map((c) => (
                <tr key={c.id} className="border-t align-top">
                  <td className="p-2 tabular-nums">{new Date(c.created_at).toLocaleString()}</td>
                  <td className="p-2">{c.contact_name}<div className="text-muted-foreground tabular-nums">{c.phone}</div></td>
                  <td className="p-2">{CALL_PURPOSES[c.purpose as CallPurpose]?.label ?? c.purpose}</td>
                  <td className="p-2 uppercase">{c.status}</td>
                  <td className="p-2 max-w-sm">{c.summary ?? "—"}</td>
                </tr>
              ))}
              {data?.calls.length === 0 ? <tr><td className="p-3 text-muted-foreground" colSpan={5}>No calls yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
