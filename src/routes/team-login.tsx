import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/team-login")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { email?: string } =>
    typeof s.email === "string" ? { email: s.email } : {},
  head: () => ({
    meta: [{ title: "Work team login — Oasis HR" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: TeamLogin,
});

async function teamAccess(userId: string): Promise<"ok" | "paused" | "none"> {
  const { data: member } = await supabase
    .from("hr_members")
    .select("active")
    .eq("user_id", userId)
    .eq("role", "employee")
    .maybeSingle();
  if (member?.active) return "ok";
  return member ? "paused" : "none";
}

function TeamLogin() {
  const navigate = useNavigate();
  const { email: preset } = Route.useSearch();
  const [email, setEmail] = useState(preset ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (data.user && await teamAccess(data.user.id) === "ok") {
        await navigate({ to: "/hr", search: { v: "home" }, replace: true });
      }
    });
  }, [navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { error, data } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message.includes("Invalid") ? "Wrong email or password." : error.message);
      if (!data.user) throw new Error("Sign-in failed.");
      const access = await teamAccess(data.user.id);
      if (access !== "ok") {
        await supabase.auth.signOut();
        throw new Error(access === "paused" ? "Your team access is paused." : "This login is only for work team employees.");
      }
      toast.success("Welcome back");
      await navigate({ to: "/hr", search: { v: "home" }, replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-muted/40 px-4 py-12 text-foreground">
      <div className="w-full max-w-sm border border-border bg-card">
        <div className="border-b border-border bg-foreground px-5 py-4 text-background">
          <p className="text-[10px] uppercase tracking-[0.18em] opacity-70">Oasis HR</p>
          <p className="mt-1 text-sm font-semibold">Work team login</p>
        </div>
        <form onSubmit={submit} className="space-y-3 px-5 py-5">
          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Email</span>
            <Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Password</span>
            <Input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          <Button type="submit" disabled={busy} className="w-full rounded-none">{busy ? "Signing in…" : "Sign in"}</Button>
        </form>
        <p className="border-t border-border px-5 py-3 text-center text-[11px] text-muted-foreground">
          <Link to="/login" className="underline">Choose another login</Link>
        </p>
      </div>
    </main>
  );
}
