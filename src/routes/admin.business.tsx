import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createMilestone,
  listMilestones,
  setMilestoneStatus,
  type MilestoneRecord,
} from "@/lib/knl.functions";
import { company, milestoneCategories, statusTone, taskStatuses } from "@/lib/knl-business";
import { formatMoney } from "@/lib/plans";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/business")({
  head: () => ({
    meta: [
      { title: "Company set-up — KnL Admin" },
      {
        name: "description",
        content:
          "KnL Technologies' own build-out: business registration, tax, banking, brand, domain and business email, landing page and content.",
      },
      { property: "og:title", content: "Company set-up — KnL Admin" },
      {
        property: "og:description",
        content: "Milestones, cost and status for standing up KnL Technologies as a business.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: () => listMilestones(),
  component: BusinessPage,
});

function BusinessPage() {
  const milestones = Route.useLoaderData();
  const router = useRouter();
  const setStatus = useServerFn(setMilestoneStatus);
  const add = useServerFn(createMilestone);
  const refresh = () => void router.invalidate();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("legal");
  const [cost, setCost] = useState("0");
  const [provider, setProvider] = useState("");

  const done = milestones.filter((m) => m.status === "done").length;
  const spend = milestones
    .filter((m) => m.status === "done")
    .reduce((a, m) => a + m.cost, 0);
  const committed = milestones.reduce((a, m) => a + m.cost, 0);

  return (
    <div className="space-y-6 p-5 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Company
          </p>
          <h1 className="mt-1.5 text-lg font-semibold tracking-tight">{company.name} set-up</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Everything a starting business has to stand up — registration, banking, brand, digital
            presence and content — tracked like any other deployment.
          </p>
        </div>
        <Button size="sm" className="h-8 text-xs" onClick={() => setOpen((v) => !v)}>
          {open ? "Close" : "Add milestone"}
        </Button>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Milestones" value={`${done} / ${milestones.length}`} note="complete" />
        <Stat label="Spent" value={formatMoney(spend, "GHS")} note="on completed items" />
        <Stat label="Committed" value={formatMoney(committed, "GHS")} note="full programme" />
        <Stat label="Customer zero" value="KnL" note="running the engine on itself" />
      </section>

      {open ? (
        <section className="panel grid gap-3 p-5 md:grid-cols-4">
          <label className="block space-y-1 md:col-span-2">
            <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Milestone
            </span>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Register for VAT"
              className="h-8 text-xs"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Category
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-8 w-full border border-border bg-background px-2 text-xs text-foreground"
            >
              {milestoneCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Cost (GHS)
            </span>
            <Input
              type="number"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              className="tabular h-8 text-xs"
            />
          </label>
          <label className="block space-y-1 md:col-span-3">
            <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Provider
            </span>
            <Input
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="Ghana Revenue Authority"
              className="h-8 text-xs"
            />
          </label>
          <div className="flex items-end">
            <Button
              size="sm"
              className="h-8 w-full text-xs"
              onClick={() =>
                void add({
                  data: {
                    category: category as "legal",
                    title,
                    detail: null,
                    cost: Number(cost) || 0,
                    currency: "GHS",
                    provider: provider || null,
                    due_date: null,
                  },
                }).then((r) => {
                  if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                  toast.success("Milestone added");
                  setTitle("");
                  setProvider("");
                  setCost("0");
                  setOpen(false);
                  refresh();
                })
              }
            >
              Save
            </Button>
          </div>
        </section>
      ) : null}

      {milestoneCategories.map((c) => {
        const rows = milestones.filter((m) => m.category === c.id);
        if (rows.length === 0) return null;
        return (
          <section key={c.id} className="panel p-5">
            <h2 className="border-b border-border pb-2 text-sm font-semibold tracking-tight">
              {c.label}
            </h2>
            <div className="divide-y divide-border/70">
              {rows.map((m) => (
                <MilestoneRow
                  key={m.id}
                  milestone={m}
                  onStatus={(status) =>
                    void setStatus({ data: { id: m.id, status } }).then((r) => {
                      if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                      refresh();
                    })
                  }
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function MilestoneRow({
  milestone,
  onStatus,
}: {
  milestone: MilestoneRecord;
  onStatus: (status: "pending" | "in_progress" | "done" | "blocked") => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-[13px]",
            milestone.status === "done" && "text-muted-foreground line-through",
          )}
        >
          {milestone.title}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {milestone.detail ?? milestone.provider ?? "—"}
        </p>
      </div>
      <span className="tabular text-[11px] text-muted-foreground">
        {milestone.cost > 0 ? formatMoney(milestone.cost, milestone.currency) : "no cost"}
      </span>
      <div className="flex gap-1">
        {taskStatuses.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onStatus(s)}
            className={cn(
              "border px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] transition-colors",
              milestone.status === s
                ? cn("border-primary/50 bg-tier1-soft", statusTone[s])
                : "border-transparent text-muted-foreground hover:border-border",
            )}
          >
            {s.replace("_", " ")}
          </button>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="panel p-4">
      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <p className="tabular mt-2 text-base font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{note}</p>
    </div>
  );
}
