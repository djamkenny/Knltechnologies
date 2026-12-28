import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getMyStock,
  getMySellerStatus,
  listStockItem,
  type StockItem,
} from "@/lib/reseller.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/my-stock")({
  head: () => ({ meta: [{ title: "My stock — KnL Mall" }] }),
  component: MyStockPage,
});

const cedis = (n: number) => `GH₵${Number(n || 0).toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;

function MyStockPage() {
  const { data: status } = useQuery({ queryKey: ["seller-status"], queryFn: () => getMySellerStatus() });
  const { data } = useQuery({ queryKey: ["my-stock"], queryFn: () => getMyStock() });

  const application = status?.application ?? null;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold">My stock</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Everything you bought in a combo. List units in your own store at your own price.
      </p>

      {application && application.status === "pending" ? (
        <p className="mt-6 rounded-[4px] border border-border bg-muted/40 p-4 text-sm">
          Your seller application is with our team. We will open your store as soon as it is approved.
        </p>
      ) : null}
      {application && application.status === "declined" ? (
        <p className="mt-6 rounded-[4px] border border-destructive/40 p-4 text-sm">
          Your application was declined. {application.decline_reason ?? ""}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild size="sm"><Link to="/wholesale">Browse combos</Link></Button>
        {status?.hasStore ? (
          <Button asChild size="sm" variant="outline"><Link to="/store">My store</Link></Button>
        ) : null}
      </div>

      {data?.orders?.length ? (
        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Combo orders
          </h2>
          <ul className="mt-3 space-y-2">
            {data.orders.map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border px-3 py-2 text-xs"
              >
                <span>{new Date(order.created_at).toLocaleDateString()}</span>
                <span>{order.qty} combo(s)</span>
                <span className="font-semibold">{cedis(order.amount)}</span>
                <span className="uppercase tracking-[0.12em]">
                  {order.released ? "released" : order.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Units you own
        </h2>
        {!data?.stock?.length ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Nothing yet. Buy a combo and your units appear here the moment payment is confirmed.
          </p>
        ) : (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {data.stock.map((item) => (
              <StockCard key={item.id} item={item} canList={Boolean(data.hasStore)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StockCard({ item, canList }: { item: StockItem; canList: boolean }) {
  const queryClient = useQueryClient();
  const available = item.qty_total - item.qty_listed - item.qty_sold;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: item.name,
    price: String(item.suggested_price || 0),
    qty: String(Math.max(1, available)),
    description: item.description,
  });

  async function publish() {
    setBusy(true);
    try {
      const result = await listStockItem({
        data: {
          id: item.id,
          title: form.title,
          price: Number(form.price) || 0,
          qty: Number(form.qty) || 1,
          description: form.description,
        },
      });
      if (!result.ok) {
        toast.error(result.error ?? "Could not list this item");
        return;
      }
      toast.success("Listed in your store");
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["my-stock"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-[6px] border border-border bg-card p-4">
      <div className="flex gap-3">
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="size-16 rounded-[4px] object-cover" />
        ) : null}
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{item.name}</h3>
          <p className="text-xs text-muted-foreground">
            {available} unlisted · {item.qty_listed} listed · {item.qty_sold} sold
          </p>
          <p className="text-xs text-muted-foreground">
            Suggested price {cedis(item.suggested_price)}
          </p>
        </div>
      </div>

      {open ? (
        <div className="mt-3 space-y-2">
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Listing title" />
          <div className="grid grid-cols-2 gap-2">
            <Input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Your price" inputMode="decimal" />
            <Input value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} placeholder="How many" inputMode="numeric" />
          </div>
          <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short description" />
          <div className="flex gap-2">
            <Button size="sm" onClick={publish} disabled={busy}>
              {busy ? "Listing…" : "Publish to my store"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <Button
          size="sm"
          className="mt-3"
          disabled={!canList || available < 1}
          onClick={() => setOpen(true)}
        >
          {available < 1 ? "All units listed" : canList ? "List these units" : "Store not ready"}
        </Button>
      )}
    </article>
  );
}
