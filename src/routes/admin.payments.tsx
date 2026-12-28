import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getStripeKeys, removeStripeKeys, saveStripeKeys, testStripeConnection } from "@/lib/stripe-keys.functions";
import { getPaystackKeys, removePaystackKeys, savePaystackKeys, testPaystackConnection } from "@/lib/paystack-keys.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/payments")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Payments — KnL Admin" },
      { name: "description", content: "Connect KnL's Stripe account keys for card payments." },
      { property: "og:title", content: "Payments — KnL Admin" },
      { property: "og:description", content: "Connect KnL's Stripe account keys for card payments." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PaymentsAdmin,
});

const box = "rounded-md border border-border bg-card p-5";
const lbl = "mb-1 block text-[10px] uppercase tracking-[0.18em] text-muted-foreground";

function PaystackSection() {
  const get = useServerFn(getPaystackKeys);
  const save = useServerFn(savePaystackKeys);
  const test = useServerFn(testPaystackConnection);
  const remove = useServerFn(removePaystackKeys);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-paystack-keys"], queryFn: () => get() });
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin-paystack-keys"] });

  async function onSave() {
    setBusy(true);
    const r = await save({ data: { secret_key: secret.trim() } });
    setBusy(false);
    if (!r.ok) return void toast.error(r.error ?? "Could not save the key.");
    toast.success(`Verified and saved — connected to ${r.account}.`);
    setSecret("");
    refresh();
  }

  async function onTest() {
    setBusy(true);
    const r = await test();
    setBusy(false);
    if (r.ok) { toast.success(`Connection works — ${r.account}.`); refresh(); }
    else toast.error(r.error ?? "Test failed.");
  }

  async function onRemove() {
    if (!window.confirm("Remove the saved Paystack key? MoMo and card payments will stop working.")) return;
    await remove();
    toast.success("Paystack key removed.");
    refresh();
  }

  return (
    <div className={cn(box, "mt-4")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Paystack</p>
          <p className="text-xs text-muted-foreground">MoMo and card payments for credits, plans, passes and store orders.</p>
        </div>
        {isLoading ? null : data?.connected ? (
          <span className="font-mono text-xs text-tier1">
            Connected ••••{data.secret_last4}{data.source === "environment" ? " · from server settings" : data.verified_at ? " · verified" : ""}
          </span>
        ) : (
          <span className="font-mono text-xs text-muted-foreground">Not connected</span>
        )}
      </div>

      <div className="mt-4">
        <label className="block">
          <span className={lbl}>Secret key (Paystack → Settings → API Keys &amp; Webhooks)</span>
          <Input type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)}
            placeholder={data?.source === "saved" ? "Paste a new sk_live_… key to replace" : "sk_live_… or sk_test_…"} />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy || !secret.trim()} onClick={onSave}>
          {busy ? "Working…" : "Save key"}
        </Button>
        {data?.connected && (
          <Button size="sm" variant="outline" disabled={busy} onClick={onTest}>Test connection</Button>
        )}
        {data?.source === "saved" && (
          <Button size="sm" variant="outline" disabled={busy} onClick={onRemove} className="text-destructive">Remove</Button>
        )}
      </div>

      <p className="mt-3 text-[11px] text-muted-foreground">
        {data?.source === "environment"
          ? "A key is already configured in the server settings. Saving one here replaces it — handy when you rotate keys."
          : "Money from this key lands in your Paystack balance and pays out to your bank or MoMo. The same key also secures the payment webhook."}
        {data?.updated_at ? ` Last updated ${new Date(data.updated_at).toLocaleString()}.` : ""}
      </p>
    </div>
  );
}

function PaymentsAdmin() {
  const get = useServerFn(getStripeKeys);
  const save = useServerFn(saveStripeKeys);
  const test = useServerFn(testStripeConnection);
  const remove = useServerFn(removeStripeKeys);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-stripe-keys"], queryFn: () => get() });
  const [secret, setSecret] = useState("");
  const [publishable, setPublishable] = useState("");
  const [webhook, setWebhook] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin-stripe-keys"] });

  async function onSave() {
    setBusy(true);
    const r = await save({
      data: {
        secret_key: secret.trim() || undefined,
        publishable_key: publishable.trim() || undefined,
        webhook_secret: webhook.trim() || undefined,
      },
    });
    setBusy(false);
    if (!r.ok) return void toast.error(r.error ?? "Could not save the keys.");
    toast.success(r.account ? `Verified and saved — connected to ${r.account}.` : "Keys saved.");
    setSecret(""); setPublishable(""); setWebhook("");
    refresh();
  }

  async function onTest() {
    setBusy(true);
    const r = await test();
    setBusy(false);
    if (r.ok) { toast.success(`Connection works — ${r.account}.`); refresh(); }
    else toast.error(r.error ?? "Test failed.");
  }

  async function onRemove() {
    if (!window.confirm("Remove the saved Stripe keys? Card payments will stop working.")) return;
    await remove();
    toast.success("Stripe keys removed.");
    refresh();
  }

  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Settings</span>
      <h1 className="text-xl font-semibold">Payments</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Connect KnL's own Stripe and Paystack accounts. Keys are encrypted before they are stored and are never shown again — only the last 4 characters.
      </p>

      <PaystackSection />

      <div className={cn(box, "mt-5")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Stripe</p>
            <p className="text-xs text-muted-foreground">Card payments for credit packs, plans and store orders.</p>
          </div>
          {isLoading ? null : data?.connected ? (
            <span className="font-mono text-xs text-tier1">
              Connected ••••{data.secret_last4}{data.verified_at ? " · verified" : ""}
            </span>
          ) : (
            <span className="font-mono text-xs text-muted-foreground">Not connected</span>
          )}
        </div>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className={lbl}>Secret key (Stripe → Developers → API keys)</span>
            <Input type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)}
              placeholder={data?.connected ? "Paste a new sk_live_… key to replace" : "sk_live_… or sk_test_…"} />
          </label>
          <label className="block">
            <span className={lbl}>Publishable key (optional, for checkout forms)</span>
            <Input type="password" autoComplete="off" value={publishable} onChange={(e) => setPublishable(e.target.value)}
              placeholder={data?.publishable_key ? `${data.publishable_key.slice(0, 12)}… — paste to replace` : "pk_live_… or pk_test_…"} />
          </label>
          <label className="block">
            <span className={lbl}>Webhook signing secret (optional, Stripe → Developers → Webhooks)</span>
            <Input type="password" autoComplete="off" value={webhook} onChange={(e) => setWebhook(e.target.value)}
              placeholder={data?.webhook_last4 ? `Saved ••••${data.webhook_last4} — paste to replace` : "whsec_…"} />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" disabled={busy || (!secret.trim() && !publishable.trim() && !webhook.trim())} onClick={onSave}>
            {busy ? "Working…" : "Save keys"}
          </Button>
          {data?.connected && (
            <>
              <Button size="sm" variant="outline" disabled={busy} onClick={onTest}>Test connection</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={onRemove} className="text-destructive">Remove</Button>
            </>
          )}
        </div>

        {data?.updated_at && (
          <p className="mt-3 text-[11px] text-muted-foreground">
            Last updated {new Date(data.updated_at).toLocaleString()}.
          </p>
        )}
      </div>

      <div className={cn(box, "mt-4 text-xs text-muted-foreground")}>
        <p className="font-semibold text-foreground">Where to find these</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>Sign in to your Stripe dashboard → <span className="font-mono">Developers → API keys</span> for the secret and publishable keys.</li>
          <li><span className="font-mono">Developers → Webhooks → Add endpoint</span> gives you the signing secret after you create an endpoint.</li>
          <li>Use <span className="font-mono">sk_test_…</span> keys while testing, then switch to <span className="font-mono">sk_live_…</span> to take real payments. Money from live keys lands in your Stripe balance and pays out to your bank.</li>
        </ul>
      </div>
    </div>
  );
}
