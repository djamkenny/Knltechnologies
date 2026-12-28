import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { assignWork, registerTeamMember, TEAM_ROLES } from "@/lib/client-projects.functions";
import { ASSIGNMENT_PRESETS } from "@/lib/assignment-presets";

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
const field = "w-full border border-border bg-background px-2 py-2 text-sm";

type Member = { id: string; name: string; client: string; role: string; email: string | null };
type Client = { id: string; name: string };

export function RegisterMember() {
  const qc = useQueryClient();
  const reg = useServerFn(registerTeamMember);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<(typeof TEAM_ROLES)[number]>("content");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!name.trim()) { toast.error("Enter a name."); return; }
    setBusy(true);
    try {
      await reg({ data: { name, email, role, password } });
      toast.success(`${name} added to the team`);
      setName(""); setEmail(""); setPassword("");
      void qc.invalidateQueries({ queryKey: ["team-overview"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not add"); } finally { setBusy(false); }
  };
  return (
    <section className="min-w-0 border border-border">
      <header className="border-b border-border bg-muted/40 px-3 py-2"><span className={lbl}>Register a team member</span></header>
      <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_160px_auto] sm:items-end">
        <label className="block"><span className={lbl}>Full name</span><input className={field} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block"><span className={lbl}>Email</span><input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="their login email" /></label>
        <label className="block"><span className={lbl}>Password</span><input type="text" className={field} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="min 8 characters" autoComplete="new-password" /></label>
        <label className="block"><span className={lbl}>Role</span>
          <select className={field} value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
            {TEAM_ROLES.map((r) => <option key={r} value={r}>{r.replace(/_/g, " ")}</option>)}
          </select>
        </label>
        <button disabled={busy} onClick={() => void submit()} className="border border-foreground bg-foreground px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-background disabled:opacity-50">{busy ? "Adding…" : "Add"}</button>
      </div>
    </section>
  );
}

export function AssignWork({ team, clients }: { team: Member[]; clients: Client[] }) {
  const [clientId, setClientId] = useState("");
  // One entry per person (same email, or same name when no email).
  const people = [...new Map(team.map((m) => [m.email?.toLowerCase() || m.name, m])).values()];
  const qc = useQueryClient();
  const assign = useServerFn(assignWork);
  const [memberId, setMemberId] = useState("");
  const [presetId, setPresetId] = useState(ASSIGNMENT_PRESETS[0]!.id);
  const [custom, setCustom] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");
  const [busy, setBusy] = useState(false);
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const preset = ASSIGNMENT_PRESETS.find((p) => p.id === presetId)!;

  const submit = async () => {
    if (!memberId) { toast.error("Choose a team member first."); return; }
    if (!clientId) { toast.error("Choose the client account."); return; }
    setBusy(true);
    try {
      await assign({ data: { member_id: memberId, partner_id: clientId, preset_id: presetId, custom, due_date: due || null, priority, login_username: loginUser, login_password: loginPass } });
      toast.success("Assignment sent");
      setCustom(""); setDue(""); setLoginUser(""); setLoginPass("");
      void qc.invalidateQueries({ queryKey: ["team-overview"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not assign");
    } finally { setBusy(false); }
  };

  return (
    <section className="min-w-0 border border-border">
      <header className="border-b border-border bg-muted/40 px-3 py-2"><span className={lbl}>Assign work</span></header>
      <div className="grid gap-4 p-3 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={lbl}>1 · Team member</span>
              <select className={field} value={memberId} onChange={(e) => setMemberId(e.target.value)}>
                <option value="">Choose…</option>
                {people.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.role.replace(/_/g, " ")}</option>)}
              </select>
            </label>
            <label className="block"><span className={lbl}>Client account</span>
              <select className={field} value={clientId} onChange={(e) => setClientId(e.target.value)}>
                <option value="">Choose…</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          </div>
          <label className="block"><span className={lbl}>2 · Assignment</span>
            <select className={field} value={presetId} onChange={(e) => setPresetId(e.target.value)}>
              {ASSIGNMENT_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
          <label className="block"><span className={lbl}>3 · Extra instructions (optional)</span>
            <textarea className={field} rows={4} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Anything specific for this client…" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={lbl}>Client login email / username</span><input className={field} value={loginUser} onChange={(e) => setLoginUser(e.target.value)} placeholder="Optional" autoComplete="off" /></label>
            <label className="block"><span className={lbl}>Client account password</span><input type="password" className={field} value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="Optional" autoComplete="new-password" /></label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={lbl}>Due date</span><input type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} /></label>
            <label className="block"><span className={lbl}>Priority</span>
              <select className={field} value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)}>
                {["low", "medium", "high", "urgent"].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
          </div>
          <button disabled={busy} onClick={() => void submit()} className="w-full border border-foreground bg-foreground px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-background disabled:opacity-50">{busy ? "Sending…" : "Assign"}</button>
        </div>
        <div className="border border-border bg-muted/20 p-3">
          <p className={lbl}>Standard instructions they will see</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{preset.instructions.map((s) => <li key={s}>{s}</li>)}</ol>
          {custom.trim() && <><p className={`${lbl} mt-3`}>Your extra instructions</p><p className="mt-1 whitespace-pre-wrap text-sm">{custom}</p></>}
        </div>
      </div>
      {team.length === 0 && <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">Register a team member above first.</p>}
    </section>
  );
}
