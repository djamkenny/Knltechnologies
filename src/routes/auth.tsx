import { useEffect, useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile } from "@/lib/profile.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { email?: string } => (typeof s["email"] === "string" ? { email: s["email"] } : {}),
  head: () => ({
    meta: [
      { title: "Sign in — KnL Engine" },
      {
        name: "description",
        content:
          "Sign in to the KnL engine workspace to reach lead qualification, content production and your account.",
      },
      { property: "og:title", content: "Sign in — KnL Engine" },
      {
        property: "og:description",
        content: "Secure access to the KnL Engine lead qualification and automation workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: () => (
    <div className="flex min-h-screen items-center justify-center px-4 text-sm text-muted-foreground">
      Sign-in is unavailable right now. Refresh to try again.
    </div>
  ),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "reset";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const invited = Route.useSearch().email;
  const [email, setEmail] = useState(invited ?? "");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);

  async function resendVerification() {
    setBusy(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    setBusy(false);
    if (error) {
      toast.error(/rate|seconds/i.test(error.message) ? "Please wait a minute before requesting another email." : error.message);
      return;
    }
    setNotice("A new verification email is on its way. Check your inbox and spam folder.");
  }
  // The route is client-only; render nothing until hydration finishes so the
  // markup never fights the server placeholder (that mismatch blanked the page).
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
    if (new URLSearchParams(window.location.search).get("next") === "team") sessionStorage.setItem("knl-next", "team");
  }, []);

  // Admins land on the admin console; partners land on the engine dashboard.
  async function homeFor(): Promise<string> {
    // Team workers have their own login page; keep them off the client sign-in.
    try {
      const { data: u } = await supabase.auth.getUser();
      if (u.user) {
        const [{ data: seat }, { data: prof }, { data: roles }] = await Promise.all([
          supabase.rpc("is_linked_worker", { _user_id: u.user.id }),
          supabase.from("profiles").select("partner_id").eq("id", u.user.id).maybeSingle(),
          supabase.from("user_roles").select("role").eq("user_id", u.user.id),
        ]);
        const admin = (roles ?? []).some((r: { role: string }) => r.role === "admin");
        const { data: hr } = await supabase.from("hr_members").select("id").eq("user_id", u.user.id).maybeSingle();
        if (hr) return "/hr";
        const { data: agency } = await supabase.from("hr_agencies").select("partner_id").eq("owner_user_id", u.user.id).maybeSingle();
        if (agency) return "/hr";
        if (seat && !prof?.partner_id && !admin) {
          await supabase.auth.signOut();
          toast.error("This is the client login. Team members sign in on the Team login page.");
          return "/team-login";
        }
      }
    } catch {
      /* fall through */
    }
    // Team invites land in the team workspace.
    if (new URLSearchParams(window.location.search).get("next") === "team") sessionStorage.setItem("knl-next", "team");
    if (sessionStorage.getItem("knl-next") === "team") {
      sessionStorage.removeItem("knl-next");
      return "/team";
    }
    try {
      const profile = await getMyProfile();
      if (profile.roles.includes("admin")) return "/admin";
    } catch {
      /* profile unresolved — default to the engine dashboard */
    }
    return "/os";
  }

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    const go = async () => {
      const to = await homeFor();
      if (cancelled) return;
      // Navigation during hydration can throw a redirect object React reports
      // as "Uncaught undefined"; swallow it and let the router settle.
      try {
        navigate({ to, replace: true });
      } catch {
        /* ignore */
      }
    };
    supabase.auth.getUser().then(({ data }) => {
      if (!cancelled && data.user) void go();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) void go();
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, hydrated]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          if (/not confirmed/i.test(error.message)) {
            setUnconfirmed(true);
            throw new Error("Your email isn't verified yet. Use the button below to get a new verification email.");
          }
          if (/invalid login/i.test(error.message)) throw new Error("Wrong email or password.");
          throw error;
        }
        toast.success("Signed in");
        navigate({ to: await homeFor(), replace: true });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/confirm`,
            data: { contact_name: name.trim() || null },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setNotice("Check your inbox and confirm your email to activate the login.");
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("Password reset link sent. Check your inbox.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-sm border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-6 items-center justify-center border border-primary/40 bg-tier1-soft text-[11px] font-bold text-tier1">
              O
            </span>
            <span className="text-sm font-semibold tracking-tight">KnL Engine</span>
          </div>
          <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            {mode === "signin"
              ? "Operator access"
              : mode === "signup"
                ? "Create engine login"
                : "Recover access"}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-3 px-5 py-5">
          {mode === "signup" && (
            <Field label="Full name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ama Mensah" />
            </Field>
          )}
          <Field label="Work email">
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
            />
          </Field>
          {mode !== "reset" && (
            <Field label="Password">
              <Input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </Field>
          )}

          {notice && (
            <p className="border border-tier1/40 bg-tier1-soft px-3 py-2 text-[11px] text-tier1">
              {notice}
            </p>
          )}

          <Button type="submit" disabled={busy} className="w-full rounded-none">
            {mode === "signin" ? "Sign in" : mode === "signup" ? "Create login" : "Send reset link"}
          </Button>
        </form>

        <div className="px-5 pb-5">
          {unconfirmed && mode === "signin" && (
            <button
              type="button"
              onClick={resendVerification}
              disabled={busy || !email.trim()}
              className="mb-2 w-full border border-border px-3 py-2 text-xs font-medium transition-colors hover:border-primary/40 disabled:opacity-50"
            >
              Resend verification email
            </button>
          )}
          <p className="pt-2 text-center text-[11px] text-muted-foreground">
            KnL team member? <Link to="/team-login" className="underline">Team login</Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border px-5 py-3 text-[11px] text-muted-foreground">
          <ModeLink active={mode === "signin"} onClick={() => setMode("signin")}>
            Sign in
          </ModeLink>
          <Link to="/register" className="transition-colors hover:text-foreground">
            Register a store
          </Link>
          <ModeLink active={mode === "reset"} onClick={() => setMode("reset")}>
            Forgot password
          </ModeLink>
          <Link to="/knl" className="ml-auto hover:text-foreground">
            About KnL
          </Link>
        </div>
      </div>
    </div>
  );
}

function ModeLink({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("transition-colors hover:text-foreground", active && "text-foreground")}
    >
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
