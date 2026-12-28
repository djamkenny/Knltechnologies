import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PaymentOptions } from "@/components/business/payment-options";
import { payAccountInvoice, verifyAccountInvoice } from "@/lib/account-payments.functions";
import type { PaymentMethod } from "@/lib/payment-rules";

export function InvoicePayment({ id, pending, onPaid }: { id: string; pending?: boolean; onPaid: () => void }) {
  const pay = useServerFn(payAccountInvoice);
  const verify = useServerFn(verifyAccountInvoice);
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("paystack");
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    try {
      const result = await verify({ data: { id } });
      if (result.paid) { toast.success("Payment received — invoice paid."); onPaid(); }
      else toast.message("Payment is not confirmed yet. Please check again shortly.");
    } catch { toast.error("Could not check payment. Please try again."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    const url = new URL(window.location.href);
    if ((url.searchParams.get("reference") ?? url.searchParams.get("trxref")) !== `iv_${id}`) return;
    url.searchParams.delete("reference"); url.searchParams.delete("trxref");
    window.history.replaceState(null, "", url.toString());
    void check();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  async function start() {
    if (method === "manual") return;
    setBusy(true);
    try {
      const result = await pay({ data: { id, method, callback_url: window.location.href } });
      if (result.ok && result.checkout_url) window.location.assign(result.checkout_url);
      else toast.error(result.error ?? "Could not start payment.");
    } catch { toast.error("Could not start payment. Please try again."); }
    finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-2">
    {pending ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void check()}>{busy ? "Checking…" : "Check payment"}</Button> : <Button size="sm" disabled={busy} onClick={() => setOpen(!open)}>Pay now</Button>}
    {open && !pending && <div className="flex flex-wrap items-center gap-2">
      <PaymentOptions value={method} onChange={setMethod} disabled={busy} manual={false} />
      <Button size="sm" disabled={busy} onClick={() => void start()}>{busy ? "Opening…" : `Continue with ${method === "stripe" ? "Stripe" : "Paystack"}`}</Button>
    </div>}
  </div>;
}