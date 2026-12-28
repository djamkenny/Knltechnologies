import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buyCredits, getMyCredits, verifyCreditPayment } from "@/lib/credits.functions";
import { creditActionLabel, creditCosts, creditPacks, planCredits, type CreditPackId } from "@/lib/credits";
import { KNL_PHONE } from "@/lib/knl-contact";
import { PaymentOptions } from "@/components/business/payment-options";
import type { PaymentMethod } from "@/lib/payment-rules";
import { cn } from "@/lib/utils";

export function CreditsPanel() {
  const fetchCredits = useServerFn(getMyCredits);
  const buy = useServerFn(buyCredits);
  const verify = useServerFn(verifyCreditPayment);
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["my-credits"], queryFn: () => fetchCredits(), staleTime: 15_000 });
  const [pack, setPack] = useState<CreditPackId>("growth");
  const [method, setMethod] = useState<PaymentMethod>("paystack");
  const manual = method === "manual";
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    const ref = url.searchParams.get("reference") ?? url.searchParams.get("trxref");
    if (!ref?.startsWith("cr_")) return;
    url.searchParams.delete("reference"); url.searchParams.delete("trxref");
    window.history.replaceState(null, "", url.toString());
    void verify({ data: { reference: ref } }).then((r) => {
      if (r.credited) toast.success("Payment received — credits added.");
      else toast.message("Payment is still being confirmed. Credits appear once it clears.");
      void qc.invalidateQueries({ queryKey: ["my-credits"] });
    }).catch(() => toast.error("Could not check payment. Your credits will update after confirmation."));
  }, [verify, qc]);

  if (!data?.linked) return null;
  const total = data.plan + data.bought;

  async function start() {
    setBusy(true);
    try {
    const res = await buy({ data: { pack_id: pack, method, note, callback_url: window.location.href } });
    setBusy(false);
    if (!res.ok) return void toast.error(res.error ?? "Could not start the purchase.");
    if (res.checkout_url) return void (window.location.href = res.checkout_url);
    toast.success("Payment sent for confirmation. Credits are added once KnL confirms it.");
    setNote("");
    void qc.invalidateQueries({ queryKey: ["my-credits"] });
    } catch { toast.error("Could not start payment. Please try again."); }
    finally { setBusy(false); }
  }

  return (
    <section className="mt-6 rounded-md border border-border bg-card p-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Credit wallet</span>
          <div className="font-mono text-3xl tabular-nums">{data.unlimited ? "Unlimited" : total.toLocaleString()}</div>
          {!data.unlimited && (
            <p className="text-xs text-muted-foreground">
              {data.plan} monthly plan credits (reset on the 1st) · {data.bought} bought credits (never expire)
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
          {(Object.keys(creditCosts) as (keyof typeof creditCosts)[]).map((k) => (
            <div key={k} className="flex justify-between gap-3">
              <span className="text-muted-foreground">{creditActionLabel[k]}</span>
              <span className="font-mono tabular-nums">{creditCosts[k]} cr</span>
            </div>
          ))}
        </div>
      </div>

      {!data.unlimited && (
        <>
          <p className="mt-3 text-xs text-muted-foreground">
            Plans include monthly credits: Ignite {planCredits["ignite"]}, Engine {planCredits["engine"]}, Enterprise {planCredits["enterprise"]}.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {creditPacks.map((p) => (
              <button key={p.id} type="button" onClick={() => setPack(p.id)}
                className={cn("rounded-md border p-4 text-left transition-colors", pack === p.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/50")}>
                <div className="font-mono text-xl tabular-nums">{p.credits.toLocaleString()} credits</div>
                <div className="text-sm text-muted-foreground">GHS {p.price}</div>
              </button>
            ))}
          </div>
          <div className="mt-4"><PaymentOptions value={method} onChange={setMethod} disabled={busy} /></div>
          {manual && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-muted-foreground">Send the amount to KnL ({KNL_PHONE}), then enter the transaction ID below.</p>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="MoMo / bank transaction ID" maxLength={400} />
            </div>
          )}
          <Button className="mt-4" disabled={busy || (manual && note.trim().length < 4)} onClick={start}>
            {busy ? "Working…" : manual ? "Send for confirmation" : `Buy ${creditPacks.find((p) => p.id === pack)?.credits} credits`}
          </Button>
        </>
      )}

      {(data.purchases.length > 0 || data.ledger.length > 0) && (
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Purchases</span>
            <ul className="mt-2 divide-y divide-border text-xs">
              {data.purchases.map((p) => (
                <li key={p.id} className="flex justify-between py-1.5">
                  <span>{p.credits} cr · GHS {Number(p.amount)} · {p.method === "manual" ? "MoMo/bank" : p.method === "stripe" ? "Stripe" : "Paystack"}</span>
                  <span className={cn("uppercase", p.status === "paid" ? "text-tier1" : p.status === "pending" ? "text-tier2" : "text-muted-foreground")}>{p.status}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Recent activity</span>
            <ul className="mt-2 divide-y divide-border text-xs">
              {data.ledger.map((l) => (
                <li key={l.id} className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">{l.reason}</span>
                  <span className="font-mono tabular-nums">{l.delta > 0 ? "+" : ""}{l.delta}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
