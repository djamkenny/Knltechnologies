import { useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addHrAgencyMonth, listHrAgencies, registerHrAgency, updateHrAgency } from "@/lib/hr-admin.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/hr-agencies")({
  ssr: false,
  beforeLoad: async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw redirect({ to: "/admin-login" });
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", auth.user.id);
    if (!(roles ?? []).some((row) => row.role === "admin")) {
      throw redirect({ to: "/login" });
    }
  },
  head: () => ({ meta: [
    { title: "HR agencies — KnL Admin" }, { name: "description", content: "Register and manage recruitment agencies on KnL HR." },
    { property: "og:title", content: "HR agencies — KnL Admin" }, { property: "og:description", content: "Register and manage recruitment agencies." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminHr,
});
const inp = "h-10 w-full rounded-sm border border-border bg-background px-3 text-sm";
const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";

function AdminHr() {
  const list = useServerFn(listHrAgencies), reg = useServerFn(registerHrAgency), upd = useServerFn(updateHrAgency), month = useServerFn(addHrAgencyMonth);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-hr-agencies"], queryFn: () => list() });
  const [f, setF] = useState<null | { agency: string; contact: string; phone: string; email: string; password: string }>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-hr-agencies"] });
  const act = async (p: Promise<unknown>, ok: string) => { try { await p; toast.success(ok); await refresh(); return true; } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); return false; } };
  return <div className="space-y-5 p-4 sm:p-6">
    <div className="grid gap-3 sm:flex sm:items-end sm:justify-between"><div><p className={lbl}>KnL HR</p><h1 className="text-2xl font-bold">HR agencies</h1><p className="max-w-2xl text-sm text-muted-foreground">Recruitment agencies are registered here only. They get the separate HR workspace and never see the normal business dashboard. Agencies can pay GHS 600 monthly or receive free access from KnL.</p></div>
      <Button onClick={() => setF({ agency: "", contact: "", phone: "", email: "", password: "" })}><Plus className="size-4" />Register agency</Button></div>
    <div className="overflow-x-auto border border-border"><table className="w-full min-w-[900px] text-sm"><thead className="bg-muted/40 text-left"><tr>{["Agency", "Owner login", "Recruiters", "Active employees", "Monthly plan · GHS 600", "Status", ""].map((h) => <th key={h} className={`${lbl} px-3 py-2 font-semibold`}>{h}</th>)}</tr></thead><tbody>
      {(q.data ?? []).map((a) => <tr key={a.partnerId} className="border-t border-border"><td className="px-3 py-2"><p className="font-semibold">{a.name}</p><p className="text-xs text-muted-foreground">{a.contact ?? ""} · since {a.createdAt.slice(0, 10)}</p></td><td className="px-3 py-2 font-mono text-xs">{a.email}</td><td className="px-3 py-2 tabular-nums">{a.recruiters}</td><td className="px-3 py-2 tabular-nums">{a.employees}</td><td className="px-3 py-2 text-xs">{a.freeAccess ? <span className="font-semibold text-tier1">Free access · until disabled</span> : a.paidUntil ? <span className="font-semibold text-tier1">Paid until {a.paidUntil.slice(0, 10)}</span> : <span className="font-semibold text-destructive">Not paid — locked</span>}</td><td className="px-3 py-2">{a.active ? "Active" : "Paused"}</td>
        <td className="px-3 py-2"><div className="flex justify-end gap-1"><Button size="sm" variant="outline" onClick={() => { const n = prompt(`Add 30 days to ${a.name} for a payment received outside the app.\nNote (e.g. "Cash, 20 Dec"):`, ""); if (n !== null) void act(month({ data: { partnerId: a.partnerId, ...(n.trim() ? { note: n.trim() } : {}) } }), "30 days added"); }}>Add paid month</Button><Button size="sm" variant="outline" onClick={() => { const enabling = !a.freeAccess; if (!window.confirm(enabling ? `Enable free access for ${a.name}? It will remain free until a KnL admin turns it off.` : `Turn off free access for ${a.name}? The agency will need an active paid month to continue.`)) return; void act(upd({ data: { partnerId: a.partnerId, freeAccess: enabling } }), enabling ? "Free access enabled" : "Free access turned off"); }}>{a.freeAccess ? "End free access" : "Enable free"}</Button><Button size="sm" variant="outline" onClick={() => { const p = prompt(`New password for ${a.name} owner (min 8 characters)`); if (p) void act(upd({ data: { partnerId: a.partnerId, password: p } }), "Password updated"); }}>Set password</Button><Button size="sm" variant="outline" onClick={() => void act(upd({ data: { partnerId: a.partnerId, active: !a.active } }), a.active ? "Agency paused" : "Agency restored")}>{a.active ? "Pause" : "Restore"}</Button></div></td></tr>)}
    </tbody></table>{q.isLoading ? <p className="p-6 text-center text-sm text-muted-foreground">Loading…</p> : !q.data?.length && <p className="p-6 text-center text-sm text-muted-foreground">No agencies yet.</p>}{q.error && <p className="p-6 text-center text-sm text-destructive">{q.error.message}</p>}</div>
    {f && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-label="Register agency"><form className="grid w-full max-w-md gap-3 border border-border bg-background p-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const ok = await act(reg({ data: { ...f, ...(f.phone ? { phone: f.phone } : {}) } }), `${f.agency} registered`); setBusy(false); if (ok) setF(null); }}>
      <h2 className="text-lg font-bold">Register HR agency</h2>
      {([["agency", "Agency name"], ["contact", "Owner's full name"], ["phone", "Phone (optional)"], ["email", "Owner's email (sign-in)"], ["password", "Password (min 8 characters)"]] as const).map(([k, l]) => <label key={k} className="text-xs font-semibold">{l}<input required={k !== "phone"} minLength={k === "password" ? 8 : undefined} type={k === "email" ? "email" : "text"} className={inp} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setF(null)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Registering…" : "Register"}</Button></div>
    </form></div>}
  </div>;
}
