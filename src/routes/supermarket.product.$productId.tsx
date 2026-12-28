import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Gift, Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getSupermarketProduct,
  submitSupermarketOrder,
  type SupermarketProduct,
} from "@/lib/supermarket.functions";
import { CartButton, useCart } from "@/components/supermarket/cart";
import { money } from "@/lib/market-embed";
import { downloadOrderReceipt, type ReceiptData } from "@/lib/order-receipt";
import { canonical } from "@/lib/site";
import logoAsset from "@/assets/knl-mall-full.png.asset.json";

interface ProductLoaderData {
  product: SupermarketProduct;
  related: SupermarketProduct[];
}

export const Route = createFileRoute("/supermarket/product/$productId")({
  head: ({ loaderData }) => {
    const product = (loaderData as ProductLoaderData | undefined)?.product ?? null;
    if (!product) {
      return {
        meta: [
          { title: "Product not found — KnL Home & Style" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const description =
      product.description ??
      `${product.name} from KnL Home & Style — everyday home essentials with simple ordering and delivery confirmation.`;
    const image = product.image_url?.startsWith("https://") ? product.image_url : null;
    return {
      meta: [
        { title: `${product.name} — KnL Home & Style` },
        { name: "description", content: description },
        { property: "og:title", content: `${product.name} — KnL Home & Style` },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { property: "og:site_name", content: "KnL Mall" },
        { property: "og:url", content: canonical(`/supermarket/product/${product.id}`) },
        ...(image ? [{ property: "og:image", content: image }] : []),
        { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
        ...(image ? [{ name: "twitter:image", content: image }] : []),
        { name: "robots", content: "index, follow, max-image-preview:large" },
      ],
      links: [{ rel: "canonical", href: canonical(`/supermarket/product/${product.id}`) }],
    };
  },
  loader: async ({ params }): Promise<ProductLoaderData> => {
    const result = await getSupermarketProduct({ data: { id: params.productId } });
    if (!result.product) throw notFound();
    return { product: result.product, related: result.related };
  },
  component: SupermarketProductPage,
  notFoundComponent: ProductNotFound,
});

function ProductNotFound() {
  return (
    <div className="supermarket flex min-h-screen flex-col items-center justify-center gap-4 bg-shop-canvas px-6 text-center font-shop-body text-shop-ink">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-shop-coral">KnL Home &amp; Style</p>
      <h1 className="font-shop-display text-3xl font-semibold text-shop-green">That product is no longer on the shelf</h1>
      <Link to="/supermarket" className="text-sm font-medium text-shop-green hover:underline">
        Back to Home &amp; Style
      </Link>
    </div>
  );
}

function SupermarketProductPage() {
  const { product, related } = Route.useLoaderData() as ProductLoaderData;
  const cart = useCart();
  const [qty, setQty] = useState(1);
  const [sending, setSending] = useState(false);
  const [placed, setPlaced] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [form, setForm] = useState({ customer_name: "", email: "", phone: "", address: "", note: "" });

  const out = product.stock <= 0;
  const total = Number(product.price) * qty;
  const giveaway = related.find((item) => item.id === product.giveaway_product_id);

  async function order(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    try {
      const result = await submitSupermarketOrder({
        data: { ...form, items: [{ product_id: product.id, qty }] },
      });
      if (!result.ok) {
        toast.error(result.error ?? "Could not place your order.");
        return;
      }
      setPlaced(result.order_id ?? "");
      const r: ReceiptData = {
        id: result.order_id ?? "",
        ...form,
        currency: product.currency,
        items: [{ name: product.name, qty, unit_price: Number(product.price) }],
      };
      setReceipt(r);
      downloadOrderReceipt(r);
      toast.success("Order sent to Home & Style.");
    } catch {
      toast.error("Could not place your order. Check your details and try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="supermarket min-h-screen bg-shop-canvas font-shop-body text-shop-ink">
      <header className="sticky top-0 z-30 border-b border-shop-line bg-shop-canvas/95 backdrop-blur">
        <div className="mx-auto flex h-20 w-full max-w-[1200px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="KnL Mall home" className="flex shrink-0 items-center">
            <img src={logoAsset.url} alt="KnL Mall" className="h-10 w-auto max-w-[112px] object-contain" />
          </Link>
          <span className="hidden h-7 w-px bg-shop-line sm:block" aria-hidden />
          <Link to="/supermarket" className="hidden font-shop-display text-xl font-semibold text-shop-green sm:block">
            Home &amp; Style
          </Link>
          <CartButton className="relative ml-auto size-10 rounded-full p-0 text-shop-green hover:bg-shop-soft" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-10">
        <Link to="/supermarket" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-shop-muted hover:text-shop-green">
          <ArrowLeft className="size-4" /> Back to all products
        </Link>

        <div className="grid gap-8 lg:grid-cols-2">
          <div className="relative aspect-square overflow-hidden rounded-lg border border-shop-line bg-shop-soft">
            {product.image_url ? (
              <img src={product.image_url} alt={product.name} className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center px-6 text-center text-sm font-semibold uppercase tracking-[0.14em] text-shop-muted">
                {product.aisle}
              </div>
            )}
            {out ? (
              <span className="absolute left-4 top-4 rounded-full bg-shop-ink/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-surface">
                Out of stock
              </span>
            ) : null}
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-shop-coral">{product.aisle}</p>
            <h1 className="mt-2 font-shop-display text-3xl font-semibold leading-tight text-shop-green sm:text-4xl">
              {product.name}
            </h1>
            {product.unit || product.brand ? (
              <p className="mt-2 text-sm text-shop-muted">{[product.brand, product.unit].filter(Boolean).join(" · ")}</p>
            ) : null}
            <p className="mt-4 font-shop-display text-3xl font-semibold text-shop-green">
              {money(Number(product.price), product.currency)}
              {product.unit ? <span className="ml-2 text-sm font-normal text-shop-muted">/ {product.unit}</span> : null}
            </p>
            <p className="mt-1 text-xs text-shop-muted">
              {out ? "Currently unavailable" : `${product.stock} in stock`}
            </p>
            {giveaway ? (
              <Link
                to="/supermarket/product/$productId"
                params={{ productId: giveaway.id }}
                className="mt-5 flex items-center gap-3 rounded-[2px] border-2 border-shop-ink bg-shop-coral p-3 text-shop-ink shadow-[4px_4px_0_var(--shop-ink)]"
              >
                <span className="grid size-11 shrink-0 place-items-center overflow-hidden border-2 border-shop-ink bg-shop-surface">
                  {giveaway.image_url ? <img src={giveaway.image_url} alt="" className="size-full object-cover" /> : <Gift className="size-5" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-black uppercase tracking-[0.14em]">Free giveaway · once per order</span>
                  <span className="block truncate text-sm font-bold">{giveaway.name}</span>
                </span>
              </Link>
            ) : null}
            {product.description ? (
              <p className="mt-5 whitespace-pre-line text-sm leading-6 text-shop-ink">{product.description}</p>
            ) : null}

            {placed ? (
              <div className="mt-8 rounded-lg border border-shop-green/20 bg-shop-soft p-4 text-sm text-shop-green">
                Your order is in. Order ID <strong className="break-all select-all">{placed}</strong>. Your receipt has been downloaded; save the ID to track at /track (no account needed). Our team will contact you to confirm delivery.
                {receipt ? (
                  <Button type="button" onClick={() => downloadOrderReceipt(receipt)} className="mt-3 w-full">
                    Download order receipt
                  </Button>
                ) : null}
              </div>
            ) : out ? (
              <Button disabled variant="outline" className="mt-8 h-12 w-full border-shop-line bg-shop-soft sm:w-auto sm:px-10">
                Unavailable
              </Button>
            ) : (
              <form onSubmit={order} className="mt-8 space-y-4 rounded-lg border border-shop-line bg-shop-surface p-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center rounded-full border border-shop-line bg-shop-canvas">
                    <Button type="button" variant="ghost" size="icon" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Remove one" className="size-10 rounded-full hover:bg-shop-soft">
                      <Minus className="size-4" />
                    </Button>
                    <span className="w-10 text-center text-sm font-semibold tabular-nums">{qty}</span>
                    <Button type="button" variant="ghost" size="icon" onClick={() => setQty((q) => Math.min(q + 1, Math.max(product.stock, 1)))} aria-label="Add one" className="size-10 rounded-full hover:bg-shop-soft">
                      <Plus className="size-4" />
                    </Button>
                  </div>
                  <span className="font-shop-display text-xl font-semibold text-shop-green">{money(total, product.currency)}</span>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    cart.add(
                      {
                        id: product.id,
                        name: product.name,
                        price: Number(product.price),
                        currency: product.currency,
                        image_url: product.image_url ?? null,
                        stock: product.stock,
                        gift_name: giveaway?.name ?? null,
                      },
                      qty,
                    );
                    cart.setOpen(true);
                  }}
                  className="h-12 w-full border-shop-ink bg-shop-canvas text-shop-ink hover:bg-shop-soft"
                >
                  <ShoppingBag className="size-4" /> Add to cart
                </Button>


                {([
                  { key: "customer_name", label: "Your name", required: true },
                  { key: "email", label: "Email", required: true, type: "email" },
                  { key: "phone", label: "Phone", required: false },
                  { key: "address", label: "Delivery address", required: false },
                ] as const).map((field) => (
                  <label key={field.key} className="block">
                    <span className="mb-1.5 block text-xs font-medium text-shop-ink">
                      {field.label}{field.required ? " *" : ""}
                    </span>
                    <input
                      required={field.required}
                      type={"type" in field ? field.type : "text"}
                      value={form[field.key]}
                      onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                      className="h-11 w-full rounded-md border border-shop-line bg-shop-canvas px-3 text-sm outline-none focus:ring-2 focus:ring-shop-green/20"
                    />
                  </label>
                ))}
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-shop-ink">Note for the shopper</span>
                  <textarea rows={2} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} className="w-full rounded-md border border-shop-line bg-shop-canvas px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-shop-green/20" />
                </label>
                <Button type="submit" disabled={sending} className="h-12 w-full bg-shop-green text-shop-on-green hover:bg-shop-green/90">
                  <ShoppingBag className="size-4" />
                  {sending ? "Sending order…" : `Place order · ${money(total, product.currency)}`}
                </Button>
                <p className="text-center text-xs leading-5 text-shop-muted">We’ll contact you to confirm availability and delivery details.</p>
              </form>
            )}
          </div>
        </div>

        {related.length > 0 ? (
          <section className="mt-16">
            <h2 className="font-shop-display text-2xl font-semibold text-shop-green">More in {product.aisle}</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {related.map((item) => (
                <Link
                  key={item.id}
                  to="/supermarket/product/$productId"
                  params={{ productId: item.id }}
                  className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-shop-line bg-shop-surface shadow-sm transition-shadow hover:shadow-lg"
                >
                  <div className="relative aspect-square overflow-hidden bg-shop-soft">
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.name} loading="lazy" className="size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
                    ) : (
                      <div className="flex size-full items-center justify-center px-4 text-center text-xs font-semibold uppercase tracking-[0.14em] text-shop-muted">
                        {item.aisle}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-3 sm:p-5">
                    <span className="font-shop-display text-base font-semibold text-shop-green">
                      {money(Number(item.price), item.currency)}
                    </span>
                    <h3 className="mt-1 text-sm font-semibold leading-snug">{item.name}</h3>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      <footer className="border-t border-shop-line bg-shop-canvas">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 py-8 text-sm text-shop-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>KnL Home &amp; Style · Everyday comfort, delivered.</span>
          <Link to="/" className="font-medium text-shop-green hover:underline">Explore KnL Mall</Link>
        </div>
      </footer>
    </div>
  );
}
