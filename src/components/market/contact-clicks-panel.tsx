import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getContactClickStats } from "@/lib/market.functions";

/** WhatsApp contact clicks: full portfolio for admins, own store for sellers. */
export function ContactClicksPanel({ scope = "seller" }: { scope?: "seller" | "admin" }) {
  const load = useServerFn(getContactClickStats);
  const { data, isLoading } = useQuery({
    queryKey: ["contact-clicks", scope],
    queryFn: () => load({}),
  });

  return (
    <section className="panel p-5 md:p-6">
      <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
        WhatsApp enquiries
      </p>
      <h2 className="mt-1 text-sm font-semibold tracking-tight">
        {scope === "admin" ? "Direct contact clicks across the mall" : "Buyers who tapped your WhatsApp"}
      </h2>

      {isLoading ? (
        <p className="mt-4 text-xs text-muted-foreground">Loading…</p>
      ) : !data || data.total === 0 ? (
        <p className="mt-4 text-xs text-muted-foreground">
          No WhatsApp taps recorded yet. They appear here the moment a buyer starts a chat from a
          listing.
        </p>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Cell label="All time" value={data.total} />
            <Cell label="Last 7 days" value={data.last7} />
            <Cell label="Last 30 days" value={data.last30} />
          </div>

          {scope === "admin" && data.perStore.length ? (
            <div className="mt-5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                By store
              </p>
              <div className="mt-2 divide-y divide-border/70 border-y border-border/70">
                {data.perStore.map((s) => (
                  <div key={s.store_id} className="flex items-center gap-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-[13px]">{s.display_name}</span>
                    <span className="tabular text-[11px] text-muted-foreground">@{s.handle}</span>
                    <span className="tabular text-[12px] font-semibold">{s.clicks}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {data.perListing.length ? (
            <div className="mt-5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Top listings
              </p>
              <div className="mt-2 divide-y divide-border/70 border-y border-border/70">
                {data.perListing.map((l) => (
                  <div key={l.service_id} className="flex items-center gap-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-[13px]">{l.title}</span>
                    <span className="tabular text-[12px] font-semibold">{l.clicks}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-5">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Latest</p>
            <ul className="mt-2 space-y-1.5">
              {data.recent.map((r, i) => (
                <li key={`${r.at}-${i}`} className="text-[11px] text-muted-foreground">
                  <span className="tabular">{new Date(r.at).toLocaleString()}</span> ·{" "}
                  {scope === "admin" ? `${r.store} — ` : ""}
                  {r.listing ?? "storefront page"}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}

function Cell({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-border/70 p-3">
      <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="tabular mt-1.5 text-base font-semibold tracking-tight">{value}</p>
    </div>
  );
}
