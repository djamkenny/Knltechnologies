import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { trackSupermarketOrder } from "@/lib/supermarket.functions";
import { KNL_PHONE, KNL_WHATSAPP, KNL_WHATSAPP_INTL, ORDER_STEPS } from "@/lib/knl-contact";
import logoAsset from "@/assets/knl-mall-full.png.asset.json";
import { money } from "@/lib/market-embed";

export const Route = createFileRoute("/track")({
  validateSearch: (s: Record<string, unknown>) => ({ id: typeof s["id"] === "string" ? s["id"] : "" }),
  head: () => ({
    meta: [
      { title: "Track your order — KnL Mall" },
      { name: "description", content: "Enter your KnL Mall order ID to see delivery progress." },
      { property: "og:title", content: "Track your order — KnL Mall" },
      { property: "og:description", content: "Check the progress of your KnL Home & Style order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackPage,
});

type Result = Awaited<ReturnType<typeof trackSupermarketOrder>>;

function TrackPage() {
  const search = Route.useSearch();
  const track = useServerFn(trackSupermarketOrder);
  const [id, setId] = useState(search.id);
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      setRes(await track({ data: { id: id.trim(), contact } }));
    } catch {
      setRes({ ok: false, error: "No order matches that ID and contact." });
    } finally {
      setBusy(false);
    }
  }

  const order = res?.ok ? res.order : null;
  const stepIdx = order ? ORDER_STEPS.indexOf(order.status as (typeof ORDER_STEPS)[number]) : -1;

  return (
    <div className="supermarket min-h-screen bg-shop-canvas font-shop-body text-shop-ink">
      <header className="border-b border-shop-line bg-shop-surface">
        <div className="mx-auto flex h-16 w-full max-w-[880px] items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="KnL Mall home" className="flex items-center">
            <img src={logoAsset.url} alt="KnL Mall" className="h-9 w-auto max-w-[112px] object-contain" />
          </Link>
          <Link to="/supermarket" className="text-sm font-semibold hover:underline">Continue shopping</Link>
        </div>
      </header>

      <section className="bg-shop-ink text-shop-on-green">
        <div className="mx-auto w-full max-w-[880px] px-4 py-10 sm:px-6 sm:py-14">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-shop-coral">Order tracking</p>
          <h1 className="mt-2 font-shop-display text-3xl font-semibold sm:text-5xl">Where is my order?</h1>
          <p className="mt-3 max-w-xl text-sm opacity-80">No account needed. Enter your order ID and the email or phone you ordered with.</p>
        </div>
      </section>

      <main className="mx-auto -mt-6 w-full max-w-[880px] space-y-6 px-4 pb-16 sm:px-6">
        <form onSubmit={submit} className="grid gap-3 rounded-[2px] border border-shop-line bg-shop-surface p-4 shadow-sm sm:grid-cols-[1fr_1fr_auto] sm:p-5">
          <input required value={id} onChange={(e) => setId(e.target.value)} placeholder="Order ID" className="h-12 rounded-[2px] border border-shop-line bg-shop-canvas px-3 text-sm outline-none focus:border-shop-ink" />
          <input required value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Email or phone used" className="h-12 rounded-[2px] border border-shop-line bg-shop-canvas px-3 text-sm outline-none focus:border-shop-ink" />
          <button disabled={busy} className="h-12 rounded-[2px] bg-shop-coral px-6 text-sm font-bold text-shop-on-coral disabled:opacity-60">
            {busy ? "Checking…" : "Track order"}
          </button>
          {res && !res.ok ? <p className="text-sm font-medium text-destructive sm:col-span-3">{res.error}</p> : null}
        </form>

        {order ? (
          <div className="space-y-6 rounded-[2px] border border-shop-line bg-shop-surface p-5 sm:p-7">
            <div>
              <p className="text-sm text-shop-muted">Hi {order.customer_name}, here is your order status</p>
              <p className="mt-1 font-shop-display text-2xl font-semibold capitalize">{order.status.replace(/_/g, " ")}</p>
            </div>
            {order.status === "cancelled" ? (
              <p className="rounded-[2px] border border-destructive/40 p-3 text-sm font-semibold text-destructive">This order was cancelled.</p>
            ) : (
              <ol className="grid grid-cols-4 gap-2">
                {ORDER_STEPS.map((st, i) => (
                  <li key={st} className="text-center">
                    <div className={`mx-auto grid size-9 place-items-center rounded-full border-2 text-xs font-bold ${i <= stepIdx ? "border-shop-ink bg-shop-coral" : "border-shop-line text-shop-muted"}`}>
                      {i <= stepIdx ? "✓" : i + 1}
                    </div>
                    <p className={`mt-2 text-[10px] font-bold uppercase tracking-[0.08em] sm:text-xs ${i <= stepIdx ? "" : "text-shop-muted"}`}>{st.replace(/_/g, " ")}</p>
                  </li>
                ))}
              </ol>
            )}

            <div>
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-shop-muted">Items</h2>
              <ul className="mt-2 divide-y divide-shop-line text-sm">
                {order.items.map((it, k) => (
                  <li key={k} className="flex justify-between gap-3 py-2">
                    <span>{it.is_giveaway ? "FREE · " : `${it.qty} × `}{it.name}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex justify-between border-t border-shop-ink pt-3 font-bold">
                <span>Total</span><span>{money(order.total, order.currency)}</span>
              </p>
            </div>

            {order.rider_name || order.rider_phone || order.delivery_photo_url ? (
              <div className="rounded-[2px] border border-shop-line bg-shop-soft p-4">
                <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-shop-muted">Dispatch rider</h2>
                {order.rider_name || order.rider_phone ? (
                  <p className="mt-2 text-sm">
                    <strong>{order.rider_name ?? "KnL rider"}</strong>
                    {order.rider_phone ? <> · <a className="font-semibold underline" href={`tel:${order.rider_phone}`}>{order.rider_phone}</a></> : null}
                  </p>
                ) : null}
                {order.delivery_photo_url ? (
                  <img src={order.delivery_photo_url} alt="Delivery reference" className="mt-3 max-h-80 w-full rounded-[2px] border border-shop-line object-cover" />
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="rounded-[2px] border border-shop-line bg-shop-surface p-4 text-sm">
          <p className="font-semibold">Need help with your order?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="rounded-[2px] border border-shop-ink px-4 py-2 font-semibold" href={`tel:${KNL_PHONE}`}>Call {KNL_PHONE}</a>
            <a className="rounded-[2px] bg-shop-ink px-4 py-2 font-semibold text-shop-on-green" href={`https://wa.me/${KNL_WHATSAPP_INTL}`}>WhatsApp {KNL_WHATSAPP}</a>
          </div>
        </div>
      </main>
    </div>
  );
}
