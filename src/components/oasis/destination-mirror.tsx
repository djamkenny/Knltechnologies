import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listDestinationRecords, type DestinationView } from "@/lib/destinations.functions";
import { cn } from "@/lib/utils";

/**
 * Mirror of every configured delivery destination and the records the
 * automation engine has written into it.
 */
export function DestinationMirror() {
  const load = useServerFn(listDestinationRecords);
  const [items, setItems] = useState<DestinationView[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const data = await load({});
        if (!cancelled) setItems(data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    const poll = window.setInterval(() => void run(), 20000);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [load]);

  return (
    <section className="panel">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-3">
        <h2 className="text-sm font-semibold tracking-tight">Configured destinations</h2>
        <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          delivered records read back live
        </span>
      </header>

      {loading && items.length === 0 ? (
        <p className="tabular px-5 py-4 text-[11px] text-muted-foreground">reading destinations…</p>
      ) : items.length === 0 ? (
        <p className="tabular px-5 py-4 text-[11px] text-muted-foreground">
          no destinations configured yet — add one on the Setup page
        </p>
      ) : (
        <div className="divide-y divide-border">
          {items.map((d) => (
            <article key={`${d.provider}-${d.label}`} className="px-5 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    d.status === "online" ? "bg-tier1" : "bg-muted-foreground",
                  )}
                />
                <h3 className="text-sm font-medium">{d.label}</h3>
                <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  {d.status}
                </span>
                {d.tiers.length > 0 ? (
                  <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    tiers {d.tiers.join(" · ")}
                  </span>
                ) : null}
                {d.rows.length > 0 ? (
                  <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    {d.rows.length} records
                  </span>
                ) : null}
              </div>

              {d.summary.length > 0 ? (
                <dl className="tabular mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-muted-foreground">
                  {d.summary.map((s) => (
                    <div key={s.key} className="flex gap-2">
                      <dt className="uppercase tracking-[0.14em]">{s.key}</dt>
                      <dd className="max-w-[320px] truncate text-foreground">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}

              {d.error ? (
                <p className="tabular mt-3 text-[11px] text-muted-foreground">{d.error}</p>
              ) : d.rows.length === 0 ? (
                <p className="tabular mt-3 text-[11px] text-muted-foreground">
                  no records delivered yet
                </p>
              ) : (
                <div className="mt-3 max-h-[320px] overflow-auto rounded-sm border border-border">
                  <table className="tabular w-full min-w-[720px] text-[11px]">
                    <thead className="sticky top-0 bg-card">
                      <tr className="border-b border-border text-left uppercase tracking-[0.12em] text-muted-foreground">
                        {d.headers.map((h, i) => (
                          <th key={`${h}-${i}`} className="whitespace-nowrap px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {d.rows.map((row, ri) => (
                        <tr key={ri} className="border-b border-border last:border-0">
                          {d.headers.map((_, ci) => (
                            <td key={ci} className="max-w-[260px] truncate px-3 py-1.5">
                              {row[ci] ?? ""}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
