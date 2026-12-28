import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save, UserRound, Wallet, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getMyWorkerProfile, saveMyWorkerProfile, listWorkerProfiles } from "@/lib/worker-profile.functions";
import { PAYMENT_LABELS, WORKER_PAYMENT_METHODS, workerProfileSchema, type WorkerProfileInput } from "@/lib/worker-profile";

const field = "w-full min-w-0 rounded-sm border border-input bg-background px-3 py-2 text-sm";
const initial: WorkerProfileInput = { full_name: "", phone: "", location: "", emergency_name: "", emergency_phone: "", skills: "", availability: "", payment_method: "mtn_momo", account_name: "", account_number: "", bank_name: "", bank_branch: "" };

export function WorkerAccount({ name }: { name: string }) {
  const get = useServerFn(getMyWorkerProfile);
  const { data, isPending, error } = useQuery({ queryKey: ["my-worker-profile"], queryFn: () => get() });
  if (isPending) return <p className="py-6 text-sm text-muted-foreground">Loading account…</p>;
  if (error) return <p className="py-6 text-sm text-destructive">Could not load your account details.</p>;
  const parsed = workerProfileSchema.safeParse(data?.profile);
  return <AccountForm key={data?.profile?.updated_at ?? "new"} profile={parsed.success ? parsed.data : { ...initial, full_name: name }} email={data?.email ?? ""} />;
}

function AccountForm({ profile, email }: { profile: WorkerProfileInput; email: string }) {
  const [form, setForm] = useState<WorkerProfileInput>(profile);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const save = useServerFn(saveMyWorkerProfile);
  const qc = useQueryClient();
  const input = (key: keyof WorkerProfileInput, label: string, required = false, type = "text") => (
    <label className="grid min-w-0 gap-1.5 text-xs font-medium">{label}<input className={field} type={type} required={required} maxLength={key === "phone" || key === "emergency_phone" ? 20 : 200} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>
  );
  return <div className="max-w-4xl space-y-8 py-6">
    <form className="space-y-7" onSubmit={async (e) => {
      e.preventDefault();
      const parsed = workerProfileSchema.safeParse(form);
      if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check your details."); return; }
      setBusy(true);
      try { await save({ data: parsed.data }); toast.success("Account details saved"); await qc.invalidateQueries({ queryKey: ["my-worker-profile"] }); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Could not save."); }
      finally { setBusy(false); }
    }}>
      <section>
        <h2 className="mb-4 flex items-center gap-2 font-medium"><UserRound className="size-4" />Personal details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {input("full_name", "Full name", true)}
          <label className="grid gap-1.5 text-xs font-medium">Sign-in email<input className={field} value={email} readOnly /></label>
          {input("phone", "Phone / WhatsApp", true, "tel")}{input("location", "Town / city", true)}
          {input("emergency_name", "Emergency contact name (optional)")}{input("emergency_phone", "Emergency contact phone (optional)", false, "tel")}
          <label className="grid gap-1.5 text-xs font-medium">Skills<textarea className={field} rows={3} maxLength={1000} value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} /></label>
          <label className="grid gap-1.5 text-xs font-medium">Available days and hours<textarea className={field} rows={3} maxLength={500} value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })} /></label>
        </div>
      </section>
      <section className="border-t border-border pt-6">
        <h2 className="mb-4 flex items-center gap-2 font-medium"><Wallet className="size-4" />Payment details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-xs font-medium">Preferred payment method<select className={field} value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value as WorkerProfileInput["payment_method"] })}>{WORKER_PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_LABELS[m]}</option>)}</select></label>
          {form.payment_method !== "cash" && <>{input("account_name", "Registered recipient name", true)}{input("account_number", form.payment_method === "bank" ? "Bank account number" : "Mobile money number", true)}{form.payment_method === "bank" && <>{input("bank_name", "Bank name", true)}{input("bank_branch", "Branch (optional)")}</>}</>}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Only you and KnL administrators can see these details. Never enter your PIN, password or one-time code.</p>
      </section>
      <Button type="submit" disabled={busy}><Save />{busy ? "Saving…" : "Save account details"}</Button>
    </form>
    <form className="space-y-4 border-t border-border pt-6" onSubmit={async (e) => {
      e.preventDefault();
      if (password !== confirm) { toast.error("Passwords do not match."); return; }
      setPasswordBusy(true);
      try { const { error } = await supabase.auth.updateUser({ password }); if (error) throw error; setPassword(""); setConfirm(""); toast.success("Password changed"); }
      catch { toast.error("Could not change password. Sign in again and retry."); }
      finally { setPasswordBusy(false); }
    }}>
      <h2 className="flex items-center gap-2 font-medium"><LockKeyhole className="size-4" />Account security</h2>
      <div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-xs font-medium">New password<input className={field} type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></label><label className="grid gap-1.5 text-xs font-medium">Confirm password<input className={field} type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label></div>
      <Button variant="outline" disabled={passwordBusy}>{passwordBusy ? "Changing…" : "Change password"}</Button>
    </form>
  </div>;
}

export function WorkerAccountDesk() {
  const get = useServerFn(listWorkerProfiles);
  const { data, isPending, error } = useQuery({ queryKey: ["worker-profiles"], queryFn: () => get(), refetchInterval: 30_000 });
  return <section className="min-w-0 border-t border-border pt-5">
    <h2 className="font-medium">Worker accounts & payment details</h2>
    {isPending ? <p className="py-4 text-sm text-muted-foreground">Loading worker accounts…</p> : error ? <p className="py-4 text-sm text-destructive">Could not load worker accounts.</p> : <div className="mt-3 divide-y divide-border">
      {!data?.length && <p className="py-4 text-sm text-muted-foreground">No workers have joined yet.</p>}
      {data?.map((w) => <details key={w.user_id} className="py-3">
        <summary className="cursor-pointer text-sm"><span className="font-medium">{w.profile?.full_name ?? w.name}</span><span className="ml-3 text-muted-foreground">{w.profile ? PAYMENT_LABELS[w.profile.payment_method as WorkerProfileInput["payment_method"]] : "Setup pending"}</span></summary>
        {w.profile ? <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div><p className="text-xs text-muted-foreground">Contact</p><p className="break-words">{w.email}</p><p>{w.profile.phone} · {w.profile.location}</p></div>
          <div><p className="text-xs text-muted-foreground">Payment destination</p><p>{w.profile.account_name || "Cash"}</p><p className="font-mono">{w.profile.account_number}</p><p>{w.profile.bank_name} {w.profile.bank_branch}</p></div>
          <div><p className="text-xs text-muted-foreground">Emergency contact</p><p>{w.profile.emergency_name || "Not provided"} {w.profile.emergency_phone}</p></div>
          <div><p className="text-xs text-muted-foreground">Skills</p><p className="whitespace-pre-wrap break-words">{w.profile.skills || "Not provided"}</p></div>
          <div><p className="text-xs text-muted-foreground">Availability</p><p className="whitespace-pre-wrap break-words">{w.profile.availability || "Not provided"}</p></div>
        </div> : <p className="mt-2 text-sm text-muted-foreground">This worker has not saved their account details yet.</p>}
      </details>)}
    </div>}
  </section>;
}