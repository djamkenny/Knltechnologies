import { Fragment, useState } from "react";
import { KNL_PHONE, KNL_WHATSAPP } from "@/lib/knl-contact";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  SUPERMARKET_AISLES,
  deleteSupermarketProduct,
  getSupermarketDesk,
  saveSupermarketProduct,
  setSupermarketOrderStatus,
  setSupermarketOrderDispatch,
  type SupermarketProduct,
  type SupermarketProductInput,
} from "@/lib/supermarket.functions";
import { money } from "@/lib/market-embed";
import { ImageField } from "@/components/market/image-field";
import { uploadStoreImage } from "@/lib/store-upload";

export const Route = createFileRoute("/_authenticated/supermarket-desk")({
  head: () => ({
    meta: [
      { title: "Home & Style desk — KnL Mall" },
      {
        name: "description",
        content: "Stock categories, set prices and fulfil basket orders for the KnL Home &amp; Style.",
      },
      { property: "og:title", content: "Home & Style desk — KnL Mall" },
      { property: "og:description", content: "Manage KnL Home &amp; Style stock and orders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SupermarketManager,
});

const emptyProduct: SupermarketProductInput = {
  name: "",
  description: "",
  aisle: "Fresh Produce",
  brand: "",
  unit: "",
  price: 0,
  currency: "GHS",
  image_url: "",
  stock: 0,
  featured: false,
  sort: 0,
  active: true,
  giveaway_product_id: null,
};

const STATUSES = ["new", "packing", "out_for_delivery", "completed", "cancelled"] as const;

function SupermarketManager() {
  const qc = useQueryClient();
  const load = useServerFn(getSupermarketDesk);
  const save = useServerFn(saveSupermarketProduct);
  const remove = useServerFn(deleteSupermarketProduct);
  const setStatus = useServerFn(setSupermarketOrderStatus);

  const { data, isLoading } = useQuery({ queryKey: ["supermarket-desk"], queryFn: () => load({}) });
  const [form, setForm] = useState<SupermarketProductInput>(emptyProduct);
  const [saving, setSaving] = useState(false);

  const refresh = () => qc.invalidateQueries({ queryKey: ["supermarket-desk"] });

  function edit(p: SupermarketProduct) {
    setForm({
      id: p.id,
      name: p.name,
      description: p.description ?? "",
      aisle: p.aisle,
      brand: p.brand ?? "",
      unit: p.unit ?? "",
      price: Number(p.price),
      currency: (p.currency === "USD" ? "USD" : "GHS") as "GHS" | "USD",
      image_url: p.image_url ?? "",
      stock: p.stock,
      featured: p.featured,
      sort: p.sort,
      active: p.active,
      giveaway_product_id: p.giveaway_product_id,
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await save({ data: form });
      if (!res.ok) {
        toast.error(res.error ?? "Could not save this product.");
        return;
      }
      toast.success(form.id ? "Product updated." : "Product added.");
      setForm(emptyProduct);
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  if (isLoading) {
    return <p className="p-8 text-sm opacity-70">Loading the desk…</p>;
  }

  if (!data?.manager) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <h1 className="text-xl font-semibold">Home & Style desk</h1>
        <p className="mt-3 text-sm opacity-70">
          This desk belongs to the Home & Style manager account. Ask KnL to grant you access.
        </p>
      </div>
    );
  }

  const products = data.products;
  const orders = data.orders;

  const formEl = (
        <form onSubmit={submit} className="grid gap-4 border p-4 sm:grid-cols-2">
          <Field label="Product name">
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-line"
            />
          </Field>
          <Field label="Aisle">
            <select
              value={form.aisle}
              onChange={(e) => setForm({ ...form, aisle: e.target.value })}
              className="input-line"
            >
              {SUPERMARKET_AISLES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Brand">
            <input
              value={form.brand ?? ""}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              className="input-line"
            />
          </Field>
          <Field label="Size / unit (e.g. 1kg, 6 pack)">
            <input
              value={form.unit ?? ""}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className="input-line"
            />
          </Field>
          <Field label="Price">
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
              className="input-line"
            />
          </Field>
          <Field label="Currency">
            <select
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value as "GHS" | "USD" })}
              className="input-line"
            >
              <option value="GHS">GHS</option>
              <option value="USD">USD</option>
            </select>
          </Field>
          <Field label="Stock on shelf">
            <input
              type="number"
              min={0}
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
              className="input-line"
            />
          </Field>
          <Field label="Free giveaway with this purchase">
            <select
              value={form.giveaway_product_id ?? ""}
              onChange={(e) => setForm({ ...form, giveaway_product_id: e.target.value || null })}
              className="input-line"
            >
              <option value="">No free giveaway</option>
              {products
                .filter((product) => product.id !== form.id)
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}{product.stock <= 0 ? " — out of stock" : ""}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Display order">
            <input
              type="number"
              min={0}
              value={form.sort}
              onChange={(e) => setForm({ ...form, sort: Number(e.target.value) })}
              className="input-line"
            />
          </Field>
          <div className="sm:col-span-2">
            <ImageField
              label="Product photo"
              value={String(form.image_url ?? "")}
              onChange={(url) => setForm({ ...form, image_url: url })}
            />
          </div>
          <div className="sm:col-span-2">
            <Field label="Description">
              <textarea
                rows={3}
                value={form.description ?? ""}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="input-line"
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={Boolean(form.active)}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            On the shelf (visible to shoppers)
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={Boolean(form.featured)}
              onChange={(e) => setForm({ ...form, featured: e.target.checked })}
            />
            Featured
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="border px-4 py-2 text-[11px] uppercase tracking-[0.18em] disabled:opacity-50"
            >
              {saving ? "Saving…" : form.id ? "Save changes" : "Add product"}
            </button>
            {form.id ? (
              <button
                type="button"
                onClick={() => setForm(emptyProduct)}
                className="border px-4 py-2 text-[11px] uppercase tracking-[0.18em] opacity-70"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
  );

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-10 p-4 sm:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-xl font-semibold">KnL Home &amp; Style</h1>
          <p className="mt-1 text-sm opacity-70">
            {products.length} products · {orders.filter((o) => o.status === "new").length} new orders
          </p>
        </div>
        <Link
          to="/supermarket"
          className="border px-3 py-2 text-[11px] uppercase tracking-[0.16em] hover:opacity-80"
        >
          View public page
        </Link>
      </header>

      <section>
        <h2 className="mb-3 text-[11px] uppercase tracking-[0.18em] opacity-70">
          {form.id ? "Edit product" : "Add a product"}
        </h2>
        {form.id ? <p className="text-xs opacity-60">Editing a product in the catalogue below.</p> : formEl}
      </section>

      <section>
        <h2 className="mb-3 text-[11px] uppercase tracking-[0.18em] opacity-70">Catalogue</h2>
        <div className="overflow-x-auto border">
          <table className="w-full text-left text-xs">
            <thead className="uppercase tracking-[0.14em] opacity-60">
              <tr>
                <th className="p-3">Product</th>
                <th className="p-3">Aisle</th>
                <th className="p-3">Price</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Free gift</th>
                <th className="p-3">Shelf</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                    <td className="p-4 opacity-60" colSpan={7}>
                    No products yet.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <Fragment key={p.id}>
                  <tr className="cursor-pointer border-t hover:bg-accent/40" onClick={() => (form.id === p.id ? setForm(emptyProduct) : edit(p))}>
                    <td className="p-3">{p.name}</td>
                    <td className="p-3 opacity-70">{p.aisle}</td>
                    <td className="p-3 font-mono">{money(Number(p.price), p.currency)}</td>
                    <td className="p-3 font-mono">{p.stock}</td>
                    <td className="p-3 opacity-70">
                      {products.find((item) => item.id === p.giveaway_product_id)?.name ?? "—"}
                    </td>
                    <td className="p-3 opacity-70">{p.active ? "On" : "Off"}</td>
                    <td className="p-3 text-right">
                      <button type="button" onClick={(e) => { e.stopPropagation(); edit(p); }} className="mr-3 underline">
                        Edit
                      </button>
                      <button
                        type="button"
                        className="underline opacity-70"
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (!window.confirm(`Remove ${p.name}?`)) return;
                          const res = await remove({ data: { id: p.id } });
                          if (!res.ok) toast.error(res.error ?? "Could not remove it.");
                          else {
                            toast.success("Product removed.");
                            await refresh();
                          }
                        }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                  {form.id === p.id ? (
                    <tr>
                      <td colSpan={7} className="bg-accent/20 p-3">{formEl}</td>
                    </tr>
                  ) : null}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[11px] uppercase tracking-[0.18em] opacity-70">Basket orders</h2>
        <div className="space-y-3">
          {orders.length === 0 ? (
            <p className="text-sm opacity-60">No orders yet.</p>
          ) : (
            orders.map((o) => (
              <article key={o.id} className="border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{o.customer_name}</p>
                    <p className="text-xs opacity-70">
                      {o.email}
                      {o.phone ? ` · ${o.phone}` : ""}
                    </p>
                    {o.address ? <p className="mt-1 text-xs opacity-70">{o.address}</p> : null}
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm">{money(Number(o.total), o.currency)}</p>
                    <p className="text-[11px] opacity-60">
                      {new Date(o.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-xs opacity-80">
                  {(o.items ?? []).map((item, i) => (
                    <li key={`${o.id}-${i}`}>
                      {item.is_giveaway ? "FREE · " : `${item.qty} × `}{item.name}
                      {!item.is_giveaway ? ` · ${money(Number(item.unit_price), o.currency)}` : ""}
                    </li>
                  ))}
                </ul>
                {o.note ? <p className="mt-2 text-xs italic opacity-70">“{o.note}”</p> : null}
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[10px] uppercase tracking-[0.16em] opacity-60">Status</span>
                  <select
                    value={o.status}
                    onChange={async (e) => {
                      const res = await setStatus({
                        data: { id: o.id, status: e.target.value as (typeof STATUSES)[number] },
                      });
                      if (!res.ok) toast.error(res.error ?? "Could not update the order.");
                      else await refresh();
                    }}
                    className="input-line max-w-[220px]"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => downloadReceipt(o as unknown as DeskOrder)} className="ml-auto border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em]">
                    Download order slip
                  </button>
                </div>
                <p className="mt-2 break-all font-mono text-[10px] opacity-60">Order ID {o.id}</p>
                <DispatchEditor order={o} onSaved={refresh} />
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] uppercase tracking-[0.16em] opacity-60">{label}</span>
      {children}
    </label>
  );
}

type DeskOrder = {
  id: string; customer_name: string; email: string; phone: string | null; address: string | null;
  note: string | null; total: number | string; currency: string; status: string; created_at: string;
  items: { name: string; qty: number; unit_price: number; is_giveaway?: boolean }[] | null;
};

function downloadReceipt(o: DeskOrder) {
  const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const origin = window.location.origin;
  const rows = (o.items ?? []).map((i) => `<tr><td>${i.is_giveaway ? "FREE · " : ""}${esc(i.name)}</td><td>${i.qty}</td><td>${i.is_giveaway ? "0" : esc(money(Number(i.unit_price), o.currency))}</td></tr>`).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>KnL Mall order ${esc(o.id)}</title><style>body{font-family:Arial,sans-serif;max-width:640px;margin:32px auto;color:#111}h1{margin:0}table{width:100%;border-collapse:collapse;margin:16px 0}td,th{border:1px solid #ccc;padding:6px;text-align:left}.box{border:2px solid #111;padding:12px;margin:16px 0}</style></head><body>
<h1>KnL Mall — Home &amp; Style</h1><p>Phone: ${KNL_PHONE} · WhatsApp: ${KNL_WHATSAPP}<br>${esc(origin)}</p>
<div class="box"><strong>Order ID:</strong> ${esc(o.id)}<br><strong>Date:</strong> ${esc(new Date(o.created_at).toLocaleString())}<br><strong>Status:</strong> ${esc(o.status.replace(/_/g, " "))}</div>
<h3>Customer</h3><p>${esc(o.customer_name)}<br>${esc(o.email)}${o.phone ? "<br>" + esc(o.phone) : ""}${o.address ? "<br>" + esc(o.address) : ""}</p>
<table><tr><th>Item</th><th>Qty</th><th>Unit price</th></tr>${rows}</table>
<p><strong>Total: ${esc(money(Number(o.total), o.currency))}</strong></p>${o.note ? `<p>Note: ${esc(o.note)}</p>` : ""}
<p>Track your order anytime at ${esc(origin)}/track?id=${esc(o.id)}</p></body></html>`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = `knlmall-order-${o.id.slice(0, 8)}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function DispatchEditor({
  order,
  onSaved,
}: {
  order: { id: string; rider_name?: string | null; rider_phone?: string | null; delivery_photo_url?: string | null };
  onSaved: () => unknown;
}) {
  const save = useServerFn(setSupermarketOrderDispatch);
  const [name, setName] = useState(order.rider_name ?? "");
  const [phone, setPhone] = useState(order.rider_phone ?? "");
  const [photo, setPhoto] = useState(order.delivery_photo_url ?? "");
  const [busy, setBusy] = useState(false);

  async function persist(next?: { photo?: string }) {
    setBusy(true);
    try {
      const res = await save({
        data: {
          id: order.id,
          rider_name: name || null,
          rider_phone: phone || null,
          delivery_photo_url: (next?.photo ?? photo) || null,
        },
      });
      if (!res.ok) toast.error(res.error ?? "Could not save dispatch details.");
      else {
        toast.success("Dispatch details saved.");
        await onSaved();
      }
    } finally {
      setBusy(false);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const up = await uploadStoreImage(file);
    setBusy(false);
    if (up.error) {
      toast.error(up.error);
      return;
    }
    setPhoto(up.url!);
    await persist({ photo: up.url! });
  }

  return (
    <div className="mt-3 grid gap-2 border-t pt-3 sm:grid-cols-[1fr_1fr_auto]">
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Dispatch rider name" className="input-line" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Rider phone" className="input-line" />
      <button type="button" disabled={busy} onClick={() => persist()} className="border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] disabled:opacity-50">
        Save rider
      </button>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
        {photo ? <img src={photo} alt="Delivery reference" className="h-16 w-16 border object-cover" /> : null}
        <label className="cursor-pointer border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em]">
          Take photo
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <label className="cursor-pointer border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em]">
          Upload image
          <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {busy ? <span className="text-xs opacity-60">Saving…</span> : null}
      </div>
    </div>
  );
}
