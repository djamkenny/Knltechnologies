import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  listMirrorSources,
  removeMirrorSource,
  saveMirrorSource,
  type MirrorSourceView,
} from "@/lib/destinations.functions";
import { cn } from "@/lib/utils";

interface DestinationShareProps {
  /** Keys (lead ids / emails, lowercased) already visible in the live stream. */
  liveKeys: string[];
}

/**
 * Lets an operator register the shareable URL of their delivery destination
 * (e.g. a Google Sheet) and mirrors its records here — including the ones the
 * engine delivered outside the current live window.
 */
export function DestinationShare({ liveKeys }: DestinationShareProps) {
  const load = useServerFn(listMirrorSources);
  const save = useServerFn(saveMirrorSource);
  const remove = useServerFn(removeMirrorSource);

  const [items, setItems] = useState<MirrorSourceView[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unroutedOnly, setUnroutedOnly] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await load({});
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    void refresh();
    const poll = window.setInterval(() => void refresh(), 20000);
    return () => window.clearInterval(poll);
  }, [refresh]);

  const onSave = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await save({ data: { label, url } });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setLabel("");
      setUrl("");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async (id: string) => {
    await remove({ data: { id } });
    await refresh();
  };

  const known = new Set(liveKeys.map((k) => k.toLowerCase()));

  return (
    <section className="panel mt-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-3">
        <h2 className="text-sm font-semibold tracking-tight">Destination mirror</h2>
        <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          records read from your shared destination
        </span>
      </header>

      <div className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-4">
        <label className="flex flex-col gap-1">
          <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            label
          </span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Tier 1 sheet"
            className="w-40 border border-border bg-transparent px-3 py-1.5 text-xs outline-none placeholder:text-muted-foreground focus:border-primary/50"
          />
        </label>
        <label className="flex min-w-[280px] flex-1 flex-col gap-1">
          <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            shareable url
          </span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/…"
            className="w-full border border-border bg-transparent px-3 py-1.5 text-xs outline-none placeholder:text-muted-foreground focus:border-primary/50"
          />
        </label>
        <button
          onClick={() => void onSave()}
          disabled={busy || url.trim().length === 0}
          className="border border-border px-3 py-1.5 text-xs transition-colors hover:bg-accent disabled:opacity-50"
        >
          {busy ? "Linking…" : "Link destination"}
        </button>
        <button
          onClick={() => setUnroutedOnly((v) => !v)}
          className={cn(
            "border border-border px-3 py-1.5 text-xs transition-colors",
            unroutedOnly ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent",
          )}
        >
          {unroutedOnly ? "Showing not-in-stream" : "Showing all records"}
        </button>
      </div>

      {error ? (
        <p className="tabular border-b border-border px-5 py-2 text-[11px] text-tier2">{error}</p>
      ) : null}

      {loading && items.length === 0 ? (
        <p className="tabular px-5 py-4 text-[11px] text-muted-foreground">reading destinations…</p>
      ) : items.length === 0 ? (
        <p className="tabular px-5 py-4 text-[11px] text-muted-foreground">
          no destination linked yet — paste the shareable link of the sheet the engine writes to
        </p>
      ) : (
        <div className="divide-y divide-border">
          {items.map((item) => {
            const rows = unroutedOnly
              ? item.rows.filter(
                  (row) =>
                    !row.some((cell) => cell && known.has(String(cell).trim().toLowerCase())),
                )
              : item.rows;

            return (
              <article key={item.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      item.error ? "bg-muted-foreground" : "bg-tier1",
                    )}
                  />
                  <h3 className="text-sm font-medium">{item.label}</h3>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="tabular max-w-[320px] truncate text-[11px] text-muted-foreground underline decoration-dotted"
                  >
                    {item.url}
                  </a>
                  <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    {rows.length} of {item.rows.length} records
                  </span>
                  <button
                    onClick={() => void onRemove(item.id)}
                    className="tabular ml-auto text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
                  >
                    unlink
                  </button>
                </div>

                {item.error ? (
                  <p className="tabular mt-3 text-[11px] text-muted-foreground">{item.error}</p>
                ) : rows.length === 0 ? (
                  <p className="tabular mt-3 text-[11px] text-muted-foreground">
                    {unroutedOnly
                      ? "every record in this destination is present in the live stream"
                      : "no records in this destination yet"}
                  </p>
                ) : (
                  <div className="mt-3 max-h-[360px] overflow-auto rounded-sm border border-border">
                    <table className="tabular w-full min-w-[720px] text-[11px]">
                      <thead className="sticky top-0 bg-card">
                        <tr className="border-b border-border text-left uppercase tracking-[0.12em] text-muted-foreground">
                          {item.headers.map((h, i) => (
                            <th key={`${h}-${i}`} className="whitespace-nowrap px-3 py-2 font-medium">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row, ri) => (
                          <tr key={ri} className="border-b border-border last:border-0">
                            {item.headers.map((_, ci) => (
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
            );
          })}
        </div>
      )}
    </section>
  );
}
