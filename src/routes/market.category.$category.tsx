import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { listStorefronts } from "@/lib/market.functions";
import { categoryInfo, categoryOf, isMallCategory, mallCategories } from "@/lib/mall-categories";
import { StoreRetailCard } from "@/components/market/store-retail-card";

export const Route = createFileRoute("/market/category/$category")({
  loader: async ({ params }) => {
    if (!isMallCategory(params.category)) throw notFound();
    const stores = await listStorefronts();
    return { category: params.category, stores: stores.filter((d) => categoryOf(d.store) === params.category) };
  },
  head: ({ loaderData }) => {
    const info = loaderData ? categoryInfo(loaderData.category) : null;
    const title = info ? `${info.label} stores — KnL Mall` : "Category — KnL Mall";
    const description = info ? `Shop ${info.blurb.toLowerCase()} on KnL Mall, Ghana.` : "Browse KnL Mall stores by category.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="p-10 text-center text-sm">That category does not exist. <Link to="/" className="underline">Back to KnL Mall</Link></div>
  ),
  component: CategoryPage,
});

function CategoryPage() {
  const { category, stores } = Route.useLoaderData();
  const info = categoryInfo(category);
  return (
    <div className="retail-shell min-h-screen bg-[var(--retail-canvas)] text-[var(--retail-ink)]">
      <header className="border-b bg-[var(--retail-surface)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <Link to="/" className="text-sm font-black">KnL Mall</Link>
          <nav className="flex flex-1 flex-wrap gap-2" aria-label="Mall categories">
            {mallCategories.map((c) => (
              <Link key={c.key} to="/market/category/$category" params={{ category: c.key }}
                className={`rounded-[2px] border px-3 py-1.5 text-xs font-bold ${c.key === category ? "bg-[var(--retail-yellow)] text-[var(--retail-ink)]" : "bg-[var(--retail-surface)]"}`}>
                {c.label}
              </Link>
            ))}
          </nav>
          <nav className="flex shrink-0 items-center gap-3 text-[11px] font-bold uppercase tracking-[0.12em]" aria-label="KnL pages">
            <Link to="/business-os" className="hover:underline">Business OS</Link>
            <Link to="/reels" className="hover:underline">Reels</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-extrabold">{info.label}</h1>
        <p className="mt-1 text-sm text-[var(--retail-muted)]">{info.blurb}</p>
        {category === "home-style" && (
          <Link to="/supermarket" className="mt-4 inline-block rounded-[2px] bg-[var(--retail-yellow)] px-4 py-2 text-sm font-black text-[var(--retail-ink)]">Shop the Home & Style aisle →</Link>
        )}
        {stores.length === 0 ? (
          <p className="mt-10 text-sm text-[var(--retail-muted)]">No stores in this category yet — check back soon.</p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {stores.map((d, i) => (
              <StoreRetailCard key={d.store.id} data={d} index={i} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
