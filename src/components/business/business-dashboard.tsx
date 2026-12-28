import { useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteBusinessRecord, getBusinessOverview, saveBusinessRecord, type BizSale } from "@/lib/business.functions";
import { formatMoney } from "@/lib/plans";
import { cn } from "@/lib/utils";

export type BizTab = "overview" | "sales" | "products" | "customers" | "expenses";
export const bizTabs: { key: BizTab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "sales", label: "Sales & orders" },
  { key: "products", label: "Products & stock" },
  { key: "customers", label: "Customers & leads" },
  { key: "expenses", label: "Expenses & profit" },
];

type Target = { partnerId?: string | undefined; internal?: boolean | undefined };
const money = (n: number) => formatMoney(n, "GHS");
const month = (d: string) => d.slice(0, 7);
const today = () => new Date().toISOString().slice(0, 10);

export function BusinessDashboard({ target = {}, tab, onTab, title }: { target?: Target; tab: BizTab; onTab: (t: BizTab) => void; title?: string }) {
  const fetchOverview = useServerFn(getBusinessOverview);
  const save = useServerFn(saveBusinessRecord);
  const remove = useServerFn(deleteBusinessRecord);
  const qc = useQueryClient();
  const key = ["business-overview", target.partnerId ?? null, Boolean(target.internal), "modules-v1"];
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => fetchOverview({ data: target }), retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: key });

  async function run(p: Promise<{ ok: boolean; error: string | null }>, ok: string) {
    const r = await p;
    if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
    toast.success(ok);
    refresh();
  }
  const saveRec = (kind: "sale" | "expense" | "product", values: Record<string, unknown>, id?: string) =>
    run(save({ data: { kind, values, id, target } }), "Saved");
  const delRec = (kind: "sale" | "expense" | "product", id: string) => {
    if (!window.confirm("Delete this record?")) return;
    void run(remove({ data: { kind, id, target } }), "Deleted");
  };

  const stats = useMemo(() => {
    if (!data) return null;
    const m = month(today());
    const live = data.sales.filter((s) => s.status !== "cancelled");
    const revenue = live.filter((s) => month(s.date) === m).reduce((a, s) => a + s.amount, 0);
    const spend = data.expenses.filter((e) => month(e.date) === m).reduce((a, e) => a + e.amount, 0);
    const pending = data.sales.filter((s) => s.status === "pending").length;
    const low = data.products.filter((p) => p.stock !== null && p.stock <= p.reorder_level);
    const months: { m: string; rev: number; exp: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i);
      const k = d.toISOString().slice(0, 7);
      months.push({ m: k, rev: live.filter((s) => month(s.date) === k).reduce((a, s) => a + s.amount, 0), exp: data.expenses.filter((e) => month(e.date) === k).reduce((a, e) => a + e.amount, 0) });
    }
    return { revenue, spend, profit: revenue - spend, pending, low, months };
  }, [data]);

  return (
    <div className="mx-auto min-w-0 max-w-[1300px] space-y-4 py-2 sm:px-2 sm:py-4">
      <header className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Business management</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">{title ?? data?.partnerName ?? "Your business"}</h1>
        </div>
        <span className="tabular text-[11px] text-muted-foreground">{isLoading ? "loading…" : data ? `${data.sales.length} sales · ${data.products.length} products` : ""}</span>
      </header>

      <nav className="flex gap-1 overflow-x-auto border-b border-border">
        {bizTabs.filter(t => data?.modules?.enabled?.includes(t.key === "overview" ? "reports" : t.key === "sales" ? "orders" : t.key === "expenses" ? "finance" : t.key === "customers" ? "leads" : "products")).map((t) => (
          <button key={t.key} type="button" onClick={() => onTab(t.key)}
            className={cn("shrink-0 border-b-2 px-3 py-2.5 text-xs font-medium", tab === t.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t.label}
          </button>
        ))}
      </nav>

      {error ? <p className="panel p-5 text-xs text-destructive">{(error as Error).message}</p> : null}
      {!data || !stats ? (isLoading ? <p className="text-xs text-muted-foreground">Loading your business…</p> : null) : (
        <>
          {tab === "overview" && (
            <div className="space-y-4">
              <section className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                <Stat label="Revenue this month" value={money(stats.revenue)} />
                <Stat label="Expenses this month" value={money(stats.spend)} />
                <Stat label="Profit this month" value={money(stats.profit)} tone={stats.profit < 0 ? "bad" : "good"} />
                <Stat label="Orders to fulfil" value={String(stats.pending)} />
              </section>
              <section className="grid gap-4 lg:grid-cols-2">
                <Panel title="Last 6 months">
                  <MonthBars months={stats.months} />
                </Panel>
                <Panel title={`Low stock · ${stats.low.length}`}>
                  {stats.low.length === 0 ? <Empty>All stock levels are healthy.</Empty> : stats.low.slice(0, 8).map((p) => (
                    <Row key={p.id} left={p.name} right={<span className="text-destructive">{p.stock} left</span>} />
                  ))}
                </Panel>
              </section>
              <Panel title="Recent sales">
                <SalesTable rows={data.sales.slice(0, 8)} />
              </Panel>
            </div>
          )}

          {tab === "sales" && (
            <div className="space-y-4">
              <RecordForm
                title="Record a sale"
                fields={[["item", "Item / service"], ["customer", "Customer"], ["phone", "Phone"], ["qty", "Qty", "number"], ["amount", "Amount (GHS)", "number"], ["date", "Date", "date"]]}
                initial={{ qty: "1", date: today() }}
                onSave={(v) => saveRec("sale", { ...v, status: "paid" })}
              />
              <Panel title="All sales & orders">
                <SalesTable rows={data.sales} onStatus={(s, status) => void saveRec("sale", { status }, s.id)} onDelete={(s) => delRec("sale", s.id)} />
              </Panel>
            </div>
          )}

          {tab === "products" && (
            <div className="space-y-4">
              <RecordForm
                title="Add a product"
                fields={[["name", "Name"], ["sku", "SKU"], ["unit_cost", "Cost price", "number"], ["price", "Selling price", "number"], ["stock", "In stock", "number"], ["reorder_level", "Reorder at", "number"]]}
                initial={{ reorder_level: "5" }}
                onSave={(v) => saveRec("product", v)}
              />
              <Panel title="Inventory">
                {data.products.length === 0 ? <Empty>No products yet. Businesses that don't sell products can skip this.</Empty> : (
                  <Table head={["Product", "Source", "Cost", "Price", "Margin", "Stock", ""]}>
                    {data.products.map((p) => (
                      <tr key={p.id} className="border-t border-border/70">
                        <td className="py-2 pr-3">{p.name}{p.sku ? <span className="ml-1 text-muted-foreground">· {p.sku}</span> : null}</td>
                        <td className="pr-3 text-muted-foreground">{p.source}</td>
                        <td className="tabular pr-3">{p.unit_cost ? money(p.unit_cost) : "—"}</td>
                        <td className="tabular pr-3">{money(p.price)}</td>
                        <td className="tabular pr-3">{p.unit_cost ? money(p.price - p.unit_cost) : "—"}</td>
                        <td className={cn("tabular pr-3", p.stock !== null && p.stock <= p.reorder_level && "text-destructive")}>
                          {p.source === "manual" ? (
                            <input type="number" defaultValue={p.stock ?? 0} className="h-7 w-20 border border-border bg-background px-1 text-xs"
                              onBlur={(e) => { const n = Number(e.target.value); if (n !== p.stock) void saveRec("product", { ...p, stock: n }, p.id); }} />
                          ) : p.stock ?? "—"}
                        </td>
                        <td>{p.source === "manual" ? <button className="text-[11px] text-muted-foreground hover:text-destructive" onClick={() => delRec("product", p.id)}>Delete</button> : null}</td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Panel>
            </div>
          )}

          {tab === "customers" && (
            <Panel title={`Customers & leads · ${data.customers.length}`}>
              {data.customers.length === 0 ? <Empty>Customers appear here as you record sales or receive enquiries.</Empty> : (
                <Table head={["Name", "Contact", "Orders", "Spent", "Last seen", ""]}>
                  {data.customers.map((c) => (
                    <tr key={c.key} className="border-t border-border/70">
                      <td className="py-2 pr-3">{c.name}</td>
                      <td className="pr-3 text-muted-foreground">{c.phone ?? c.email ?? "—"}</td>
                      <td className="tabular pr-3">{c.orders}</td>
                      <td className="tabular pr-3">{money(c.spent)}</td>
                      <td className="tabular pr-3">{c.last}</td>
                      <td>
                        {c.lead ? <span className="mr-2 text-[10px] uppercase tracking-[0.12em] text-tier2">Lead</span> : null}
                        {c.phone ? <a className="text-[11px] text-primary" href={`https://wa.me/${c.phone.replace(/\D/g, "").replace(/^0/, "233")}`} target="_blank" rel="noreferrer">WhatsApp</a> : null}
                      </td>
                    </tr>
                  ))}
                </Table>
              )}
            </Panel>
          )}

          {tab === "expenses" && (
            <div className="space-y-4">
              <section className="grid gap-3 sm:grid-cols-3">
                <Stat label="Revenue this month" value={money(stats.revenue)} />
                <Stat label="Expenses this month" value={money(stats.spend)} />
                <Stat label="Profit this month" value={money(stats.profit)} tone={stats.profit < 0 ? "bad" : "good"} />
              </section>
              <RecordForm
                title="Record an expense"
                fields={[["description", "Description"], ["category", "Category"], ["amount", "Amount (GHS)", "number"], ["date", "Date", "date"]]}
                initial={{ category: "stock", date: today() }}
                onSave={(v) => saveRec("expense", v)}
              />
              <Panel title="Profit by month"><MonthBars months={stats.months} /></Panel>
              <Panel title="Expenses">
                {data.expenses.length === 0 ? <Empty>No expenses recorded yet.</Empty> : (
                  <Table head={["Date", "Description", "Category", "Amount", ""]}>
                    {data.expenses.map((e) => (
                      <tr key={e.id} className="border-t border-border/70">
                        <td className="tabular py-2 pr-3">{e.date}</td>
                        <td className="pr-3">{e.description}</td>
                        <td className="pr-3 text-muted-foreground">{e.category}</td>
                        <td className="tabular pr-3">{money(e.amount)}</td>
                        <td><button className="text-[11px] text-muted-foreground hover:text-destructive" onClick={() => delRec("expense", e.id)}>Delete</button></td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Panel>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function SalesTable({ rows, onStatus, onDelete }: { rows: BizSale[]; onStatus?: (s: BizSale, status: string) => void; onDelete?: (s: BizSale) => void }) {
  if (rows.length === 0) return <Empty>No sales yet.</Empty>;
  return (
    <Table head={["Date", "Item", "Customer", "Qty", "Amount", "Status", ""]}>
      {rows.map((s) => (
        <tr key={s.id} className="border-t border-border/70">
          <td className="tabular py-2 pr-3">{s.date}</td>
          <td className="max-w-[240px] truncate pr-3">{s.item}</td>
          <td className="pr-3 text-muted-foreground">{s.customer ?? "—"}</td>
          <td className="tabular pr-3">{s.qty}</td>
          <td className="tabular pr-3">{money(s.amount)}</td>
          <td className="pr-3">
            {onStatus && s.source === "manual" ? (
              <select value={s.status} onChange={(e) => onStatus(s, e.target.value)} className="h-7 border border-border bg-background px-1 text-xs">
                {["pending", "paid", "delivered", "cancelled"].map((x) => <option key={x}>{x}</option>)}
              </select>
            ) : <span className="text-[10px] uppercase tracking-[0.12em]">{s.status}{s.source !== "manual" ? ` · ${s.source}` : ""}</span>}
          </td>
          <td>{onDelete && s.source === "manual" ? <button className="text-[11px] text-muted-foreground hover:text-destructive" onClick={() => onDelete(s)}>Delete</button> : null}</td>
        </tr>
      ))}
    </Table>
  );
}

function RecordForm({ title, fields, initial, onSave }: { title: string; fields: [string, string, string?][]; initial?: Record<string, string>; onSave: (v: Record<string, string>) => Promise<unknown> }) {
  const [v, setV] = useState<Record<string, string>>(initial ?? {});
  const [busy, setBusy] = useState(false);
  return (
    <section className="panel min-w-0 p-3 sm:p-4">
      <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <form className="grid gap-2 sm:grid-cols-3 lg:grid-cols-7" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); await onSave(v); setBusy(false); setV(initial ?? {});
      }}>
        {fields.map(([k, label, type]) => (
          <Input key={k} type={type ?? "text"} placeholder={label} aria-label={label} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="h-8 text-xs" />
        ))}
        <Button type="submit" size="sm" className="h-8 text-xs" disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
      </form>
    </section>
  );
}

function MonthBars({ months }: { months: { m: string; rev: number; exp: number }[] }) {
  const max = Math.max(1, ...months.flatMap((m) => [m.rev, m.exp]));
  return (
    <div className="space-y-2">
      {months.map((m) => (
        <div key={m.m} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-2 text-[11px]">
          <span className="tabular text-muted-foreground">{m.m}</span>
          <div className="space-y-1">
            <div className="h-1.5 bg-tier1" style={{ width: `${(m.rev / max) * 100}%` }} />
            <div className="h-1.5 bg-tier2" style={{ width: `${(m.exp / max) * 100}%` }} />
          </div>
          <span className={cn("tabular text-right", m.rev - m.exp < 0 && "text-destructive")}>{money(m.rev - m.exp)}</span>
        </div>
      ))}
      <p className="pt-1 text-[10px] text-muted-foreground">Top bar revenue · bottom bar expenses · right profit</p>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="panel min-w-0 p-3 sm:p-4">
      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className={cn("tabular mt-2 break-words text-base font-semibold sm:text-lg", tone === "bad" && "text-destructive", tone === "good" && "text-tier1")}>{value}</p>
    </div>
  );
}
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel min-w-0 p-3 sm:p-4">
      <h2 className="mb-3 border-b border-border pb-2 text-sm font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="max-w-full overflow-x-auto overscroll-x-contain" tabIndex={0} role="region" aria-label="Business records">
      <table className="w-full min-w-[620px] text-left text-xs">
        <thead><tr>{head.map((h, i) => <th key={i} className="pb-2 pr-3 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function Row({ left, right }: { left: ReactNode; right: ReactNode }) {
  return <div className="flex justify-between border-t border-border/70 py-2 text-xs first:border-t-0"><span className="truncate">{left}</span>{right}</div>;
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="py-3 text-xs text-muted-foreground">{children}</p>;
}
