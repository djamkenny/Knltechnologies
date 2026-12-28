import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/studio-invite")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Join KNL Studio — set up your account" },
      { name: "description", content: "Accept your KNL Studio invite and choose a password." },
      { property: "og:title", content: "Join KNL Studio" },
      { property: "og:description", content: "Accept your KNL Studio invite and choose a password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: InvitePage,
});

function InvitePage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => { setReady(!!data.session); setEmail(data.session?.user.email ?? ""); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setReady(!!s); setEmail(s?.user.email ?? ""); });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) { toast.error("The passwords don't match."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Your Studio account is ready");
    navigate({ to: "/studio", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <form onSubmit={submit} className="w-full max-w-sm border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">KNL Studio invite</p>
          <h1 className="mt-1 text-sm font-semibold">Set up your Studio account</h1>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {ready ? `Signed in as ${email}. Choose a password to finish.` : "Open this page from the invite link in your email."}
          </p>
        </div>
        <div className="space-y-3 px-5 py-5">
          <Input type="password" required minLength={8} placeholder="New password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} disabled={!ready} />
          <Input type="password" required minLength={8} placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={!ready} />
          <Button type="submit" className="w-full" disabled={!ready || busy}>{busy ? "Saving…" : "Finish and open Studio"}</Button>
          <p className="text-[10px] text-muted-foreground">After this you'll add your own Gemini or OpenAI key in Studio → Settings.</p>
        </div>
      </form>
    </div>
  );
}
