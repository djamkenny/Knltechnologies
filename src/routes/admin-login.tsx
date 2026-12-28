import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/admin-login")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { email?: string } =>
    typeof s.email === "string" ? { email: s.email } : {},
  head: () => ({
    meta: [{ title: "Administrator login — Oasis HR" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: AdminLogin,
});

async function isAdmin(userId: string) {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  return (data ?? []).some((row) => row.role === "admin");
}

function AdminLogin() {
  const navigate = useNavigate();
  const { email: preset } = Route.useSearch();
  const [email, setEmail] = useState(preset ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (data.user && await isAdmin(data.user.id)) {
        await navigate({ to: "/admin/hr-agencies", replace: true });
      }
    });
  }, [navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { error, data } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message.includes("Invalid") ? "Wrong email or password." : error.message);
      if (!data.user || !await isAdmin(data.user.id)) {
        await supabase.auth.signOut();
        throw new Error("This login is only for Oasis HR administrators.");
      }
      toast.success("Welcome back");
      await navigate({ to: "/admin/hr-agencies", replace: true });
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
          <p className="mt-1 text-sm font-semibold">Administrator login</p>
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
