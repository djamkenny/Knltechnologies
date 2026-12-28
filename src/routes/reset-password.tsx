import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Set a new password — KnL Engine" },
      { name: "description", content: "Choose a new password for your KnL engine login." },
      { property: "og:title", content: "Set a new password — KnL Engine" },
      { property: "og:description", content: "Choose a new password for your KnL engine login." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated");
    navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <form onSubmit={submit} className="w-full max-w-sm border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h1 className="text-sm font-semibold tracking-tight">Set a new password</h1>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Choose the password you'll use for the engine from now on.
          </p>
        </div>
        <div className="space-y-3 px-5 py-5">
          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              New password
            </span>
            <Input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </label>
          <Button type="submit" disabled={busy} className="w-full rounded-none">
            Update password
          </Button>
        </div>
      </form>
    </div>
  );
}
