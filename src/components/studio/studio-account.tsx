import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { buyStudioCredits, getStudioAccount, updateStudioName, verifyStudioPayment } from "@/lib/studio-access.functions";
import { studioOwnKeyPass, studioCosts, studioJobLabel, studioPacks, type StudioPackId } from "@/lib/studio-credits";
import { ChangePasswordDialog, useSignOut } from "@/components/oasis/account-actions";
import { KNL_PHONE } from "@/lib/knl-contact";
import { StudioIntegrations } from "@/components/studio/studio-integrations";
import { Button } from "@/components/ui/button";
import { PaymentOptions } from "@/components/business/payment-options";
import type { PaymentMethod } from "@/lib/payment-rules";
import { cn } from "@/lib/utils";

const box = "rounded-[2px] border border-studio-line bg-studio-panel p-3";
const lbl = "mb-1 block font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted";
const inp = "w-full rounded-[2px] border border-studio-line bg-studio-card px-2 py-1.5 text-xs outline-none focus:border-studio-cyan";
const btn = "studio-btn rounded-[2px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40";
const ghost = "rounded-[2px] border border-studio-line px-3 py-1 text-[11px] hover:border-studio-cyan";

export function StudioAccount() {
  const qc = useQueryClient();
  const get = useServerFn(getStudioAccount);
  const rename = useServerFn(updateStudioName);
  const buy = useServerFn(buyStudioCredits);
  const verify = useServerFn(verifyStudioPayment);
  const signOut = useSignOut();
  const { data } = useQuery({ queryKey: ["studio-account"], queryFn: () => get() });
  const [name, setName] = useState("");
  const [pwOpen, setPwOpen] = useState(false);
  const [pack, setPack] = useState<StudioPackId>("s1500");
  const [method, setMethod] = useState<PaymentMethod>("paystack");
  const manual = method === "manual";
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["studio-account"] });

  useEffect(() => { if (data) setName(data.fullName); }, [data]);
  useEffect(() => {
    const url = new URL(window.location.href);
    const ref = url.searchParams.get("reference") ?? url.searchParams.get("trxref");
    if (!ref?.startsWith("sc_")) return;
    url.searchParams.delete("reference"); url.searchParams.delete("trxref");
    window.history.replaceState(null, "", url.toString());
    void verify({ data: { reference: ref } }).then((r) => {
      if (r.credited) toast.success("Payment received — credits added.");
      else toast.message("Payment is still being confirmed. Credits appear once it clears.");
      refresh();
    }).catch(() => toast.error("Could not check payment. Your account updates after confirmation."));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function start(packId: string = pack) {
    setBusy(true);
    const url = new URL(window.location.href); url.searchParams.set("s", "account");
    try {
    const r = await buy({ data: { pack_id: packId, method, note: note || undefined, callback_url: url.toString() } });
    setBusy(false);
    if (!r.ok) return void toast.error(r.error ?? "Could not start the purchase.");
    if (r.checkout_url) return void (window.location.href = r.checkout_url);
    toast.success("Sent for confirmation. Credits are added once KnL confirms your payment.");
    setNote(""); refresh();
    } catch { toast.error("Could not start payment. Please try again."); }
    finally { setBusy(false); }
  }

  const chosen = studioPacks.find((p) => p.id === pack);
  if (!chosen) return null;
  return (
    <div className="space-y-3 p-3 sm:p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">My account</p>
      <div className="grid max-w-3xl gap-3 md:grid-cols-2">
        <div className={box}>
          <p className="text-sm font-semibold">Profile</p>
          <label className="mt-2 block"><span className={lbl}>Email</span><input value={data?.email ?? ""} disabled className={cn(inp, "opacity-60")} /></label>
          <label className="mt-2 block"><span className={lbl}>Name</span><input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={inp} /></label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btn} disabled={!name.trim() || name === data?.fullName}
              onClick={async () => { const r = await rename({ data: { fullName: name } }); if (r.ok) { toast.success("Name saved"); refresh(); } else toast.error(r.error ?? "Failed"); }}>Save name</button>
            <button type="button" className={ghost} onClick={() => setPwOpen(true)}>Change password</button>
            <button type="button" className={cn(ghost, "text-studio-amber")} onClick={() => void signOut()}>Sign out</button>
          </div>
        </div>
        <div className={box}>
          <p className="text-sm font-semibold">Studio credits</p>
          <p className="mt-1 font-mono text-3xl tabular-nums">{data?.unlimited ? "Unlimited" : (data?.balance ?? 0).toLocaleString()}</p>
          <ul className="mt-2 space-y-0.5 text-[11px]">
            {(Object.keys(studioCosts) as (keyof typeof studioCosts)[]).map((k) => (
              <li key={k} className="flex justify-between"><span className="text-studio-muted">{studioJobLabel[k]} on KnL AI</span><span className="font-mono">{studioCosts[k]} cr</span></li>
            ))}
            <li className="flex justify-between"><span className="text-studio-muted">Anything on your own key</span><span className="font-mono">free</span></li>
          </ul>
        </div>
      </div>

      {data && !data.unlimited && <div className="max-w-3xl space-y-2">
        <p className={lbl}>Payment method</p>
        <PaymentOptions value={method} onChange={setMethod} disabled={busy} />
        {manual && <input aria-label="Pass payment reference" value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="Transaction reference" className={inp} />}
      </div>}
      {data && !data.unlimited ? (
        <div className={cn(box, "max-w-3xl")}>
          <p className="text-sm font-semibold">Own-API monthly pass · ${studioOwnKeyPass.price} USD / month</p>
          <p className="mt-1 text-[11px] text-studio-muted">Needed to run Studio on your own API keys. KnL AI with credits doesn't need it.</p>
          <p className="mt-1 font-mono text-[11px]">
            {data?.passUntil && new Date(data.passUntil) > new Date()
              ? `Active until ${new Date(data.passUntil).toLocaleDateString()}`
              : "Not active"}
          </p>
          <Button type="button" className={cn(btn, "mt-2")} disabled={busy || (manual && !note.trim())} onClick={() => void start(studioOwnKeyPass.id)}>
            {busy ? "Working…" : manual ? "Send pass payment for confirmation" : `Pay $${studioOwnKeyPass.price} for 30 days`}
          </Button>
          <p className="mt-1 text-[10px] text-studio-muted">Uses your selected payment method above. Paying again adds another 30 days.</p>
        </div>
      ) : null}

      {data && !data.unlimited ? (
        <div className={cn(box, "max-w-3xl")}>
          <p className="text-sm font-semibold">Buy credits from KnL (USD)</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {studioPacks.map((p) => (
              <button key={p.id} type="button" onClick={() => setPack(p.id)}
                className={cn("rounded-[2px] border p-3 text-left", pack === p.id ? "border-studio-cyan" : "border-studio-line hover:border-studio-cyan/50")}>
                <div className="font-mono text-lg tabular-nums">{p.credits.toLocaleString()} cr</div>
                <div className="text-[11px] text-studio-muted">${p.price} USD</div>
              </button>
            ))}
          </div>
          {manual ? (
            <div className="mt-2 space-y-1">
              <p className="text-[11px] text-studio-muted">Send ${chosen.price} USD to KnL (contact {KNL_PHONE}), then enter the transaction reference.</p>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="Transaction reference" className={inp} />
            </div>
          ) : null}
          <Button type="button" className={cn(btn, "mt-3")} disabled={busy || (manual && !note.trim())} onClick={() => void start()}>
            {busy ? "Working…" : manual ? "Send for confirmation" : `Buy ${chosen.credits.toLocaleString()} credits for $${chosen.price}`}
          </Button>
          {(data?.purchases.length || data?.ledger.length) ? (
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div><span className={lbl}>Purchases</span>
                <ul className="divide-y divide-studio-line text-[11px]">
                  {data.purchases.map((p) => (
                    <li key={p.id} className="flex justify-between py-1"><span>{p.credits === 0 ? "Monthly pass" : `${p.credits} cr`} · ${p.amount} · {p.method === "manual" ? "transfer" : p.method === "stripe" ? "Stripe" : "Paystack"}</span><span className="uppercase text-studio-muted">{p.status}</span></li>
                  ))}
                </ul>
              </div>
              <div><span className={lbl}>Recent activity</span>
                <ul className="divide-y divide-studio-line text-[11px]">
                  {data.ledger.map((l) => (
                    <li key={l.id} className="flex justify-between py-1"><span className="text-studio-muted">{l.reason}</span><span className="font-mono">{l.delta > 0 ? "+" : ""}{l.delta}</span></li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <StudioIntegrations />
      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
    </div>
  );
}
