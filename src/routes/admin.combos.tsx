import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  confirmComboOrder,
  deleteCombo,
  getComboDesk,
  saveCombo,
  type Combo,
} from "@/lib/reseller.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/admin/combos")({
  head: () => ({ meta: [{ title: "Combos — KnL admin" }] }),
  component: CombosPage,
});

type Draft = {
  id: string | null;
  name: string;
  description: string;
  image_url: string;
  kind: "bundle" | "pack";
  wholesale_price: string;
  suggested_unit_price: string;
  stock: string;
  active: boolean;
  items: { product_id: string | null; name: string; image_url: string; qty: string; suggested_unit_price: string }[];
};

const emptyDraft: Draft = {
  id: null,
  name: "",
  description: "",
  image_url: "",
  kind: "bundle",
  wholesale_price: "",
  suggested_unit_price: "",
  stock: "0",
  active: true,
  items: [{ product_id: null, name: "", image_url: "", qty: "1", suggested_unit_price: "" }],
};

const cedis = (n: number) => `GH₵${Number(n || 0).toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;

function CombosPage() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["combo-desk"], queryFn: () => getComboDesk() });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const products = data?.products ?? [];

  function edit(combo: Combo) {
    setDraft({
      id: combo.id,
      name: combo.name,
      description: combo.description,
      image_url: combo.image_url ?? "",
      kind: combo.kind === "pack" ? "pack" : "bundle",
      wholesale_price: String(combo.wholesale_price),
      suggested_unit_price: String(combo.suggested_unit_price),
      stock: String(combo.stock),
      active: combo.active,
      items: combo.items.length
        ? combo.items.map((i) => ({
            product_id: i.product_id,
            name: i.name,
            image_url: i.image_url ?? "",
            qty: String(i.qty),
            suggested_unit_price: String(i.suggested_unit_price),
          }))
        : emptyDraft.items,
    });
  }

  async function save() {
    if (!draft) return;
    setBusy(true);
    try {
      const result = await saveCombo({
        data: {
          ...draft,
          items: draft.items.filter((i) => i.name.trim()),
        },
      });
      if (!result.ok) {
        toast.error(result.error ?? "Could not save the combo");
        return;
      }
      toast.success("Combo saved");
      setDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["combo-desk"] });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    await deleteCombo({ data: { id } });
    void queryClient.invalidateQueries({ queryKey: ["combo-desk"] });
  }

  async function confirm(id: string) {
    const result = await confirmComboOrder({ data: { id } });
    if (!result.ok) {
      toast.error(result.error ?? "Could not confirm");
      return;
    }
    toast.success("Payment confirmed — stock released to the buyer");
    void queryClient.invalidateQueries({ queryKey: ["combo-desk"] });
  }

  if (data && !data.admin)
    return <div className="p-8 text-sm">This page is for KnL admins.</div>;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Reseller combos</h1>
          <p className="text-xs text-muted-foreground">
            Wholesale packs sellers buy and resell single units from.
          </p>
        </div>
        <Button size="sm" onClick={() => setDraft({ ...emptyDraft })}>New combo</Button>
      </div>

      {draft ? (
        <section className="mt-6 space-y-3 rounded-[4px] border border-border p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Combo name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <Input placeholder="Photo link" value={draft.image_url} onChange={(e) => setDraft({ ...draft, image_url: e.target.value })} />
            <Input placeholder="Wholesale price (GHS)" inputMode="decimal" value={draft.wholesale_price} onChange={(e) => setDraft({ ...draft, wholesale_price: e.target.value })} />
            <Input placeholder="Suggested resale price per unit" inputMode="decimal" value={draft.suggested_unit_price} onChange={(e) => setDraft({ ...draft, suggested_unit_price: e.target.value })} />
            <Input placeholder="Combos in stock" inputMode="numeric" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} />
            <select
              className="h-10 rounded-[4px] border border-border bg-background px-2 text-sm"
              value={draft.kind}
              onChange={(e) => setDraft({ ...draft, kind: e.target.value as "bundle" | "pack" })}
              aria-label="Combo type"
            >
              <option value="bundle">Bundle of different items</option>
              <option value="pack">Pack of one item</option>
            </select>
          </div>
          <Textarea rows={3} placeholder="Description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />

          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">What is inside</p>
            {draft.items.map((item, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_80px_120px_auto]">
                <select
                  className="h-10 rounded-[4px] border border-border bg-background px-2 text-sm"
                  value={item.product_id ?? ""}
                  aria-label="Shop product"
                  onChange={(e) => {
                    const product = products.find((p) => p.id === e.target.value);
                    const items = [...draft.items];
                    items[index] = {
                      ...item,
                      product_id: product?.id ?? null,
                      name: product?.name ?? item.name,
                      image_url: product?.image_url ?? item.image_url,
                      suggested_unit_price: product ? String(product.price) : item.suggested_unit_price,
                    };
                    setDraft({ ...draft, items });
                  }}
                >
                  <option value="">Custom item…</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <Input
                  placeholder="Item name"
                  value={item.name}
                  onChange={(e) => {
                    const items = [...draft.items];
                    items[index] = { ...item, name: e.target.value };
                    setDraft({ ...draft, items });
                  }}
                />
                <Input
                  placeholder="Qty"
                  inputMode="numeric"
                  value={item.qty}
                  onChange={(e) => {
                    const items = [...draft.items];
                    items[index] = { ...item, qty: e.target.value };
                    setDraft({ ...draft, items });
                  }}
                />
                <Input
                  placeholder="Resale each"
                  inputMode="decimal"
                  value={item.suggested_unit_price}
                  onChange={(e) => {
                    const items = [...draft.items];
                    items[index] = { ...item, suggested_unit_price: e.target.value };
                    setDraft({ ...draft, items });
                  }}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDraft({ ...draft, items: draft.items.filter((_, i) => i !== index) })}
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setDraft({
                  ...draft,
                  items: [...draft.items, { product_id: null, name: "", image_url: "", qty: "1", suggested_unit_price: "" }],
                })
              }
            >
              Add item
            </Button>
          </div>

          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
            Active (visible on the wholesale page)
          </label>

          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save combo"}</Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
          </div>
        </section>
      ) : null}

      <section className="mt-8 space-y-2">
        {(data?.combos ?? []).map((combo) => {
          const resale = combo.items.reduce(
            (sum, i) => sum + i.qty * Number(i.suggested_unit_price || combo.suggested_unit_price),
            0,
          );
          return (
            <div key={combo.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border px-3 py-2 text-xs">
              <span className="font-semibold">{combo.name}</span>
              <span>{combo.items.reduce((s, i) => s + i.qty, 0)} units</span>
              <span>Cost {cedis(combo.wholesale_price)}</span>
              <span>Resale {cedis(resale)}</span>
              <span>Margin {cedis(resale - combo.wholesale_price)}</span>
              <span>{combo.stock} in stock</span>
              <span className="uppercase tracking-[0.12em]">{combo.active ? "live" : "off"}</span>
              <span className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => edit(combo)}>Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => remove(combo.id)}>Delete</Button>
              </span>
            </div>
          );
        })}
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground">Combo orders</h2>
        <div className="mt-3 space-y-2">
          {(data?.orders ?? []).map((order) => (
            <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border px-3 py-2 text-xs">
              <span>{new Date(order.created_at).toLocaleDateString()}</span>
              <span>{order.buyer_email}</span>
              <span>{order.qty} combo(s)</span>
              <span className="font-semibold">{cedis(order.amount)}</span>
              <span className="uppercase tracking-[0.12em]">{order.released ? "released" : order.status}</span>
              {!order.released ? (
                <Button size="sm" onClick={() => confirm(order.id)}>Confirm payment</Button>
              ) : null}
            </div>
          ))}
          {!(data?.orders ?? []).length ? (
            <p className="text-xs text-muted-foreground">No combo orders yet.</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
