import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { subscribeNewsletter } from "@/lib/email-marketing.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function NewsletterSignup({ brand, title, className }: { brand: "knl_tech" | "knl_mall" | "knl_studio"; title?: string; className?: string }) {
  const subscribe = useServerFn(subscribeNewsletter);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <form
      className={className ?? "mx-auto w-full max-w-md space-y-2 px-4 py-6 text-center"}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await subscribe({ data: { email, brand } });
          setDone(true);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Could not subscribe");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-sm font-semibold">{title ?? "Get news and offers by email"}</p>
      {done ? (
        <p className="text-xs text-muted-foreground">Thanks — you're subscribed. You can unsubscribe from any email.</p>
      ) : (
        <>
          <div className="flex gap-2">
            <Input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email address" />
            <Button type="submit" disabled={busy}>{busy ? "…" : "Subscribe"}</Button>
          </div>
          <p className="text-[11px] text-muted-foreground">By subscribing you agree to receive marketing emails. Unsubscribe anytime.</p>
        </>
      )}
    </form>
  );
}
