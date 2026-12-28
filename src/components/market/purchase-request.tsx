import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, CircleCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { submitPurchaseRequest } from "@/lib/market-orders.functions";
import { money } from "@/lib/market-embed";

export interface RequestTarget {
  id: string;
  title: string;
  kind: string;
  price: number;
  currency: string;
}

export function PurchaseRequestDialog({
  handle,
  target,
  onClose,
}: {
  handle: string;
  target: RequestTarget;
  onClose: () => void;
}) {
  const submit = useServerFn(submitPurchaseRequest);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    buyer_name: "",
    email: "",
    phone: "",
    company: "",
    quantity: 1,
    budget: "",
    message: "",
  });

  const isProduct = target.kind === "product";
  const set = (k: keyof typeof form, v: string | number) =>
    setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const res = await submit({
        data: {
          service_id: target.id,
          handle,
          buyer_name: form.buyer_name,
          email: form.email,
          phone: form.phone,
          company: form.company,
          quantity: form.quantity,
          ...(form.budget.trim() !== "" && Number.isFinite(Number(form.budget))
            ? { budget: Number(form.budget) }
            : {}),
          message: form.message,
        },
      });
      if (res.ok) setDone(true);
      else setError(res.error ?? "Could not send your request.");
    } catch (err) {
      setError((err as Error).message || "Could not send your request.");
    } finally {
      setSending(false);
    }
  }

  const field = "luxury-field w-full";
  const label = "mb-2 block text-xs font-medium text-luxe-muted";

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="luxury-overlay fixed inset-0 z-[70]" />
        <Dialog.Content className="luxury-order fixed left-1/2 top-1/2 z-[71] max-h-[90dvh] w-[calc(100%-2rem)] max-w-[540px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-md border border-luxe-line bg-luxe-surface p-6 text-luxe-ink sm:p-9">
          <div className="flex items-start justify-between gap-4 border-b border-luxe-line pb-6">
            <div className="min-w-0">
              <p className="mb-3 text-xs font-medium uppercase text-luxe-accent">KnL Mall · {isProduct ? "Your order" : "Your booking"}</p>
              <Dialog.Title className="font-luxe-display text-3xl leading-tight">{target.title}</Dialog.Title>
              <Dialog.Description className="mt-3 text-sm text-luxe-muted">{target.price > 0 ? money(target.price, target.currency) : "Price on request"}{target.price > 0 ? " per unit" : ""}</Dialog.Description>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close request" className="shrink-0 text-luxe-muted hover:bg-luxe-soft"><X /></Button></Dialog.Close>
          </div>
          {done ? (
            <div className="py-10 text-center">
              <CircleCheck className="mx-auto mb-5 size-10 text-luxe-accent" />
              <h3 className="font-luxe-display text-3xl">Beautifully taken care of.</h3>
              <p className="mt-3 text-sm leading-6 text-luxe-muted">Your request has been sent. The seller will be in touch to confirm the details.</p>
              <Button variant="luxury" onClick={onClose} className="mt-7 h-12 w-full">Continue browsing <ArrowRight /></Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-6 space-y-5">
              {error ? <p role="alert" className="border border-destructive p-3 text-sm text-destructive">{error}</p> : null}
              <p className="font-luxe-display text-xl">Your details</p>
              <label className="block"><span className={label}>Your name</span><input required minLength={2} maxLength={120} autoComplete="name" className={field} value={form.buyer_name} onChange={(e) => set("buyer_name", e.target.value)} /></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label><span className={label}>Email</span><input required type="email" maxLength={200} autoComplete="email" className={field} value={form.email} onChange={(e) => set("email", e.target.value)} /></label>
                <label><span className={label}>Phone (optional)</span><input type="tel" maxLength={60} autoComplete="tel" className={field} value={form.phone} onChange={(e) => set("phone", e.target.value)} /></label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label><span className={label}>Company (optional)</span><input maxLength={160} className={field} value={form.company} onChange={(e) => set("company", e.target.value)} /></label>
                <label><span className={label}>{isProduct ? "Quantity" : "Units / sessions"}</span><input type="number" min={1} max={999} className={field} value={form.quantity} onChange={(e) => set("quantity", Number(e.target.value) || 1)} /></label>
              </div>
              <label className="block"><span className={label}>Your budget ({target.currency}) · optional</span><input type="number" min={0} step="any" max={100000000} placeholder={target.price > 0 ? String(target.price * form.quantity) : "e.g. 500"} className={field} value={form.budget} onChange={(e) => set("budget", e.target.value)} /></label>
              <label className="block"><span className={label}>{isProduct ? "Delivery details / notes" : "What do you need?"}</span><textarea rows={3} maxLength={1500} className={field} value={form.message} onChange={(e) => set("message", e.target.value)} /></label>
              {target.price > 0 ? <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-luxe-line pt-5"><span className="text-sm text-luxe-muted">Estimated total</span><span className="font-luxe-display text-3xl">{money(target.price * form.quantity, target.currency)}</span></div> : null}
              <Button variant="luxury" type="submit" disabled={sending} className="h-12 w-full">{sending ? "Sending…" : isProduct ? "Send purchase request" : "Send service request"}<ArrowRight /></Button>
              <p className="text-center text-xs leading-5 text-luxe-muted">The seller confirms availability and final details before payment.</p>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
