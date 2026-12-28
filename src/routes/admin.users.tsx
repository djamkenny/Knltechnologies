import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Input } from "@/components/ui/input";
import { listAllUsers, type AdminUserRow } from "@/lib/admin-users.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/users")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "All users — KnL Admin" },
      { name: "description", content: "Every KnL login in one place: self sign-ups and accounts created from the dashboard." },
      { property: "og:title", content: "All users — KnL Admin" },
      { property: "og:description", content: "Every KnL login across Business OS, Mall, Studio and KnL Technologies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AllUsers,
});

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
type Tab = "all" | "self" | "admin" | "unlinked";
const AREAS = ["All areas", "Business OS", "KnL Technologies", "KnL Studio", "Admin", "Not linked"];

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "—");

function AllUsers() {
  const list = useServerFn(listAllUsers);
  const { data = [], isLoading, error } = useQuery({ queryKey: ["admin-all-users"], queryFn: () => list() });
  const [tab, setTab] = useState<Tab>("all");
  const [area, setArea] = useState("All areas");
  const [q, setQ] = useState("");

  const counts = useMemo(() => ({
    all: data.length,
    self: data.filter((u) => u.source === "self").length,
    admin: data.filter((u) => u.source === "admin").length,
    unlinked: data.filter((u) => u.areas.includes("Not linked")).length,
  }), [data]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.filter((u: AdminUserRow) =>
      (tab === "all" || (tab === "unlinked" ? u.areas.includes("Not linked") : u.source === tab)) &&
      (area === "All areas" || u.areas.includes(area)) &&
      (!s || [u.email, u.name, u.partner_name ?? ""].some((v) => v.toLowerCase().includes(s))),
    );
  }, [data, tab, area, q]);

  const tabs: [Tab, string][] = [["all", "All users"], ["self", "Signed up themselves"], ["admin", "Added by you"], ["unlinked", "Not linked"]];

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] space-y-5 p-3 sm:p-6">
      <div>
        <p className={lbl}>Clients</p>
        <h1 className="text-2xl font-semibold tracking-tight">All users</h1>
        <p className="mt-1 text-sm text-muted-foreground">Everyone who can log in — across KnL Technologies, Business OS, KnL Mall and KnL Studio.</p>
      </div>

      <div className="grid grid-cols-2 border border-border md:grid-cols-4">
        {tabs.map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)}
            className={cn("border-border p-3 text-left transition-colors [&:not(:last-child)]:border-r", tab === k ? "bg-accent" : "hover:bg-muted")}>
            <div className={lbl}>{t}</div>
            <div className="tabular mt-1 text-2xl font-semibold">{counts[k]}</div>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or business" className="sm:max-w-sm" />
        <select value={area} onChange={(e) => setArea(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
      </div>

      {error ? <p className="text-sm text-destructive">{(error as Error).message}</p> : null}

      <div className="overflow-x-auto border border-border">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-muted/50">
            <tr className="text-left">
              {["User", "How they joined", "Business / account", "Areas", "Sign-in", "Joined", "Last login"].map((h) => (
                <th key={h} className={cn(lbl, "px-3 py-2 font-medium")}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="px-3 py-6 text-muted-foreground">Loading users…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-6 text-muted-foreground">No users match.</td></tr>
            ) : rows.map((u) => (
              <tr key={u.id} className="border-t border-border align-top">
                <td className="px-3 py-2.5">
                  <div className="font-medium">{u.name || "—"}</div>
                  <div className="text-xs text-muted-foreground">{u.email}</div>
                </td>
                <td className="px-3 py-2.5">
                  <span className={cn("rounded-sm border px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em]",
                    u.source === "admin" ? "border-primary text-primary" : "border-border text-muted-foreground")}>
                    {u.source === "admin" ? "Added by you" : "Signed up"}
                  </span>
                  {!u.confirmed && <div className="mt-1 text-[10px] text-tier2">Email not confirmed</div>}
                </td>
                <td className="px-3 py-2.5">
                  {u.partner_slug ? (
                    <Link to="/admin/partners/$slug" params={{ slug: u.partner_slug }} className="underline-offset-2 hover:underline">{u.partner_name}</Link>
                  ) : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap gap-1">
                    {u.areas.map((a) => <span key={a} className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px]">{a}</span>)}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-xs capitalize text-muted-foreground">{u.method}</td>
                <td className="tabular px-3 py-2.5 text-xs">{fmt(u.created_at)}</td>
                <td className="tabular px-3 py-2.5 text-xs">{fmt(u.last_sign_in)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
