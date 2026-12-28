import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/hr-login")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { email?: string } => (typeof s["email"] === "string" ? { email: s["email"] } : {}),
  head: () => ({
    meta: [
      { title: "Agency staff login — CareerEdu Personnel" },
      { name: "description", content: "Sign-in for recruiters and employees of CareerEdu Personnel agencies." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: HrLogin,
});

/** Agency staff (active hr_members row) or agency owners may use this page. */
async function hrAccess(): Promise<"ok" | "paused" | "none"> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return "none";
  const [{ data: m }, { data: a }] = await Promise.all([
    supabase.from("hr_members").select("active").eq("user_id", data.user.id).maybeSingle(),
    supabase.from("hr_agencies").select("active").eq("owner_user_id", data.user.id).maybeSingle(),
  ]);
  if (m?.active || a?.active) return "ok";
  return m || a ? "paused" : "none";
}

function HrLogin() {
  const navigate = useNavigate();
  const { email: preset } = Route.useSearch();
  const [email, setEmail] = useState(preset ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void hrAccess().then((s) => { if (s === "ok") navigate({ to: "/hr", replace: true }); });
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message.includes("Invalid") ? "Wrong email or password. Ask your agency to reset your password." : error.message);
      const s = await hrAccess();
      if (s !== "ok") {
        await supabase.auth.signOut();
        throw new Error(s === "paused" ? "Your access is paused. Contact your agency." : "This login is only for HR agency staff.");
      }
      toast.success("Welcome back");
      navigate({ to: "/hr", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-12 text-foreground">
      <div className="w-full max-w-sm border border-border bg-card">
        <div className="border-b border-border bg-foreground px-5 py-4 text-background">
          <p className="text-[10px] uppercase tracking-[0.18em] opacity-70">KnL · HR agency</p>
          <p className="mt-1 text-sm font-semibold">Recruiter & employee login</p>
        </div>
        <form onSubmit={submit} className="space-y-3 px-5 py-5">
          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Email</span>
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Password</span>
            <Input type="password" required autoFocus={!!preset} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <p className="text-[11px] text-muted-foreground">Your password is set by your agency. Ask them to reset it if you forgot it.</p>
          <Button type="submit" disabled={busy} className="w-full rounded-none">{busy ? "Signing in…" : "Sign in"}</Button>
        </form>
        <p className="border-t border-border px-5 py-3 text-center text-[11px] text-muted-foreground">
          <Link to="/login" className="underline">Choose another login</Link>
        </p>
      </div>
    </div>
  );
}
