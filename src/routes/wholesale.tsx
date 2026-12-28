import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { listCombos, startComboCheckout, type Combo } from "@/lib/reseller.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/wholesale")({
  head: () => ({
    meta: [
      { title: "Wholesale combos — buy & resell on KnL Mall" },
      {
        name: "description",
        content:
          "Buy a KnL Mall wholesale combo at trade price, then resell the single items in your own store and keep the profit.",
      },
      { property: "og:title", content: "Wholesale combos — buy & resell on KnL Mall" },
      {
        property: "og:description",
        content: "Trade-price combos for registered KnL Mall sellers. Resell single units for profit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: () => listCombos(),
  errorComponent: () => (
    <div className="p-10 text-sm">Could not load combos right now. Refresh to try again.</div>
  ),
  notFoundComponent: () => <div className="p-10 text-sm">Nothing here.</div>,
  component: WholesalePage,
});

const cedis = (n: number) => `GH₵${Number(n || 0).toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;

function WholesalePage() {
  const combos = Route.useLoaderData();
  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto w-full max-w-6xl">
        <Link to="/" className="text-xs text-muted-foreground hover:underline">
          ← Back to KnL Mall
        </Link>
        <h1 className="mt-4 text-2xl font-bold sm:text-3xl">Buy a combo. Resell for profit.</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Each combo is a trade-price pack. Buy it once, then list the single items in your own KnL
          Mall store at the price you choose and keep the difference.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild size="sm"><Link to="/register">Register as a seller</Link></Button>
          <Button asChild size="sm" variant="outline"><Link to="/my-stock">My stock</Link></Button>
        </div>

        {combos.length === 0 ? (
          <p className="mt-10 text-sm text-muted-foreground">No combos are on sale right now.</p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {combos.map((combo) => (
              <ComboCard key={combo.id} combo={combo} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ComboCard({ combo }: { combo: Combo }) {
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const { data: session } = useQuery({
    queryKey: ["session"],
    queryFn: async () => (await supabase.auth.getSession()).data.session,
  });

  const units = combo.items.reduce((sum, item) => sum + item.qty, 0);
  const resaleValue = combo.items.reduce(
    (sum, item) => sum + item.qty * Number(item.suggested_unit_price || combo.suggested_unit_price),
    0,
  );
  const profit = resaleValue - Number(combo.wholesale_price);

  async function buy() {
    if (!session) {
      navigate({ to: "/register" });
      return;
    }
    setBusy(true);
    try {
      const result = await startComboCheckout({
        data: {
          combo_id: combo.id,
          qty,
          callback_url: `${window.location.origin}/my-stock`,
        },
      });
      if (!result.ok) {
        toast.error(result.error ?? "Could not start this order");
        return;
      }
      if (result.checkout_url) {
        window.location.href = result.checkout_url;
        return;
      }
      toast.success("Order placed. We will confirm your payment and release your stock.");
      navigate({ to: "/my-stock" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-[6px] border border-border bg-card">
      {combo.image_url ? (
        <img src={combo.image_url} alt={combo.name} className="h-44 w-full object-cover" loading="lazy" />
      ) : null}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h2 className="text-base font-semibold">{combo.name}</h2>
          {combo.description ? (
            <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">{combo.description}</p>
          ) : null}
        </div>

        <ul className="space-y-1 text-xs text-muted-foreground">
          {combo.items.slice(0, 5).map((item) => (
            <li key={item.id}>
              {item.qty} × {item.name}
            </li>
          ))}
          {combo.items.length > 5 ? <li>+ {combo.items.length - 5} more</li> : null}
        </ul>

        <dl className="grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs">
          <div>
            <dt className="text-muted-foreground">Combo price</dt>
            <dd className="text-sm font-bold">{cedis(combo.wholesale_price)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Units inside</dt>
            <dd className="text-sm font-bold">{units}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Suggested resale</dt>
            <dd className="text-sm font-bold">{cedis(resaleValue)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Your margin</dt>
            <dd className="text-sm font-bold">{cedis(profit)}</dd>
          </div>
        </dl>

        <div className="mt-auto flex items-center gap-2 pt-2">
          <input
            type="number"
            min={1}
            max={Math.max(1, combo.stock)}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
            aria-label="How many combos"
            className="h-9 w-16 rounded-[4px] border border-border bg-background px-2 text-sm"
          />
          <Button onClick={buy} disabled={busy || combo.stock < 1} className="flex-1">
            {combo.stock < 1 ? "Sold out" : busy ? "Starting…" : "Buy combo"}
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">{combo.stock} combo(s) left</p>
      </div>
    </article>
  );
}
