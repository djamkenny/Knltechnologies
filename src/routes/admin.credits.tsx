import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adjustCredits, listCreditPurchases, reviewCreditPurchase } from "@/lib/credits.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/credits")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Credits — KnL Admin" },
      { name: "description", content: "Confirm client credit payments and manage credit balances." },
      { property: "og:title", content: "Credits — KnL Admin" },
      { property: "og:description", content: "Confirm client credit payments and manage credit balances." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CreditsAdmin,
});

function CreditsAdmin() {
  const list = useServerFn(listCreditPurchases);
  const review = useServerFn(reviewCreditPurchase);
  const adjust = useServerFn(adjustCredits);
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin-credits"], queryFn: () => list(), refetchInterval: 30_000 });
  const [busy, setBusy] = useState<string | null>(null);
  const [acct, setAcct] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-credits"] });

  async function act(id: string, approve: boolean) {
    setBusy(id);
    const r = await review({ data: { id, approve } });
    setBusy(null);
    if (!r.ok) toast.error(r.error ?? "Failed"); else toast.success(approve ? "Credits added." : "Declined.");
    void refresh();
  }
  async function doAdjust() {
    const n = parseInt(amount, 10);
    if (!acct || !n) return void toast.error("Pick an account and an amount.");
    const r = await adjust({ data: { partner_id: acct, amount: n, reason: reason || "Admin adjustment" } });
    if (!r.ok) toast.error(r.error ?? "Failed"); else { toast.success("Balance updated."); setAmount(""); setReason(""); }
    void refresh();
  }

  if (isLoading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  if (error || !data) return <div className="p-6 text-sm text-destructive">Could not load credits.</div>;
  const pending = data.purchases.filter((p) => p.status === "pending" && p.method === "manual");
  const paid = data.purchases.filter((p) => p.status === "paid");
  const revenue = paid.reduce((s, p) => s + Number(p.amount), 0);

  return (
    <div className="mx-auto max-w-[1100px] space-y-6 p-6">
      <div>
        <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Clients</span>
        <h1 className="text-2xl font-semibold">Credits</h1>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[["Waiting confirmation", pending.length], ["Paid purchases", paid.length], ["Credit revenue", `GHS ${revenue.toLocaleString()}`]].map(([l, v]) => (
          <div key={l as string} className="rounded-md border border-border p-4">
            <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{l}</div>
            <div className="font-mono text-2xl tabular-nums">{v}</div>
          </div>
        ))}
      </div>

      <section className="rounded-md border border-border">
        <div className="border-b border-border px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">MoMo / bank payments to confirm</div>
        {pending.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Nothing waiting.</p> : pending.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-0">
            <div className="text-sm">
              <div className="font-medium">{p.partner_name} — {p.credits} credits · GHS {Number(p.amount)}</div>
              <div className="text-xs text-muted-foreground">Ref: {p.note} · {new Date(p.created_at).toLocaleString()}</div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" disabled={busy === p.id} onClick={() => act(p.id, true)}>Confirm & add credits</Button>
              <Button size="sm" variant="outline" disabled={busy === p.id} onClick={() => act(p.id, false)}>Decline</Button>
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-md border border-border p-4">
        <div className="mb-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Adjust a balance</div>
        <div className="flex flex-wrap gap-2">
          <select value={acct} onChange={(e) => setAcct(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
            <option value="">Choose account…</option>
            {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.plan + a.bought})</option>)}
          </select>
          <Input className="w-32" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="+50 or -20" />
          <Input className="w-64" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" />
          <Button onClick={doAdjust}>Apply</Button>
        </div>
      </section>

      <section className="rounded-md border border-border">
        <div className="border-b border-border px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">All purchases</div>
        <table className="w-full text-xs">
          <tbody>
            {data.purchases.map((p) => (
              <tr key={p.id} className="border-b border-border last:border-0">
                <td className="px-4 py-2">{p.partner_name}</td>
                <td className="font-mono tabular-nums">{p.credits} cr</td>
                <td className="font-mono tabular-nums">GHS {Number(p.amount)}</td>
                <td>{p.method === "manual" ? "MoMo/bank" : "Paystack"}</td>
                <td className={cn("uppercase", p.status === "paid" ? "text-tier1" : p.status === "pending" ? "text-tier2" : "text-muted-foreground")}>{p.status}</td>
                <td className="px-4 text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
