import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { listAdminRequests, reviewModuleRequest } from "@/lib/business-modules.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setRequestStatus } from "@/lib/account.functions";

export const Route = createFileRoute("/admin/requests")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Client requests — KnL Admin" },
      { name: "description", content: "Every tool, store, service and seller request sent by KnL clients." },
      { property: "og:title", content: "Client requests — KnL Admin" },
      { property: "og:description", content: "Every tool, store, service and seller request sent by KnL clients." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RequestsPage,
});

const kinds = { all: "All", tool: "Tools", store: "Stores", seller: "Sellers", service: "Services" } as const;
const OPEN = ["pending", "requested", "reviewing"];
type Row = NonNullable<Awaited<ReturnType<typeof listAdminRequests>>>[number];

function RequestsPage() {
  const list = useServerFn(listAdminRequests);
  const review = useServerFn(reviewModuleRequest);
  const setSvc = useServerFn(setRequestStatus);
  const qc = useQueryClient();
  const { data, error, isLoading } = useQuery({ queryKey: ["admin-requests"], queryFn: () => list(), refetchInterval: 30_000 });
  const [kind, setKind] = useState<keyof typeof kinds>("all");
  const [view, setView] = useState<"open" | "done">("open");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const all = (data ?? []) as Row[];
  const rows = all
    .filter((r) => kind === "all" || r.kind === kind)
    .filter((r) => (view === "open" ? OPEN.includes(r.status) : !OPEN.includes(r.status)))
    .filter((r) => !q || `${r.title} ${r.partner} ${r.detail ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const openTools = all.filter((r) => r.kind === "tool" && r.status === "pending");
  const count = (k: keyof typeof kinds) => all.filter((r) => (k === "all" || r.kind === k) && OPEN.includes(r.status)).length;

  async function act(ids: string[], status: "approved" | "declined") {
    setBusy(ids.join());
    try {
      for (const id of ids) await review({ data: { id, status } });
      toast.success(status === "approved" ? `${ids.length} tool${ids.length > 1 ? "s" : ""} switched on` : "Declined");
      await qc.invalidateQueries({ queryKey: ["admin-requests"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5 p-5 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Inbox</p>
          <h1 className="mt-1.5 text-lg font-semibold tracking-tight">Client requests</h1>
        </div>
        {openTools.length > 1 && (
          <Button size="sm" disabled={busy !== null} onClick={() => void act(openTools.map((r) => r.id), "approved")}>
            Approve all {openTools.length} tool requests
          </Button>
        )}
      </header>

      <div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-5">
        {(Object.keys(kinds) as (keyof typeof kinds)[]).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`bg-card p-3 text-left ${kind === k ? "outline outline-1 outline-primary" : ""}`}>
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{kinds[k]}</p>
            <p className="mt-1 font-mono text-xl tabular-nums">{count(k)}</p>
            <p className="text-[10px] text-muted-foreground">waiting</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={view === "open" ? "default" : "outline"} onClick={() => setView("open")}>Waiting</Button>
        <Button size="sm" variant={view === "done" ? "default" : "outline"} onClick={() => setView("done")}>Handled</Button>
        <Input placeholder="Search client or tool…" value={q} onChange={(e) => setQ(e.target.value)} className="h-8 max-w-xs text-xs" />
      </div>

      {error && <p className="text-sm text-destructive">Could not load requests. Make sure you are signed in as an admin.</p>}
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : rows.length === 0 ? (
        <p className="border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{view === "open" ? "Nothing waiting — you're all caught up." : "No handled requests yet."}</p>
      ) : (
        <section className="panel divide-y divide-border">
          {rows.map((r) => (
            <div key={`${r.kind}-${r.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{kinds[r.kind]} · {new Date(r.created_at).toLocaleString()}</p>
                <p className="text-sm font-medium">{r.title} <span className="text-muted-foreground">— {r.partner}</span></p>
                {r.detail && <p className="truncate text-xs text-muted-foreground">{r.detail}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className={`border px-2 py-0.5 text-[10px] uppercase ${r.status === "approved" ? "border-[hsl(var(--tier1))] text-[hsl(var(--tier1))]" : OPEN.includes(r.status) ? "border-[hsl(var(--tier2))] text-[hsl(var(--tier2))]" : "border-border text-muted-foreground"}`}>{r.status.replaceAll("_", " ")}</span>
                {r.kind === "tool" && r.status === "pending" && <>
                  <Button size="sm" disabled={busy !== null} onClick={() => void act([r.id], "approved")}>Approve & switch on</Button>
                  <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void act([r.id], "declined")}>Decline</Button>
                </>}
                {r.kind === "tool" && r.status === "declined" && (
                  <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void act([r.id], "approved")}>Approve anyway</Button>
                )}
                {r.kind === "service" && (
                  <select aria-label="Service status" value={r.status} className="border border-input bg-background p-1 text-xs" onChange={async (e) => { const res = await setSvc({ data: { id: r.id, status: e.target.value as never } }); if (!res.ok) toast.error(res.error ?? "Failed"); await qc.invalidateQueries({ queryKey: ["admin-requests"] }); }}>
                    {["requested", "reviewing", "quoted", "accepted", "in_progress", "delivered", "declined"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                  </select>
                )}
                {(r.kind === "store" || r.kind === "seller") && <Button size="sm" variant="outline" asChild><Link to="/admin/sellers">Review</Link></Button>}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
