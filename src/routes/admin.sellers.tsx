import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { decideSellerApplication, listSellerApplications } from "@/lib/reseller.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/admin/sellers")({
  head: () => ({ meta: [{ title: "Seller applications — KnL admin" }] }),
  component: SellersPage,
});

function SellersPage() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["seller-applications"],
    queryFn: () => listSellerApplications(),
  });
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [issued, setIssued] = useState<Record<string, { password: string; emailed: boolean }>>({});

  async function decide(id: string, decision: "approved" | "declined") {
    setBusy(id);
    try {
      const result = await decideSellerApplication({
        data: { id, decision, reason: reasons[id] ?? "" },
      });
      if (!result.ok) {
        toast.error(result.error ?? "Could not save that decision");
        return;
      }
      if (decision === "approved" && result.temp_password) {
        setIssued((prev) => ({
          ...prev,
          [id]: { password: result.temp_password!, emailed: Boolean(result.emailed) },
        }));
        toast.success(
          result.emailed
            ? "Approved — their store is live and the temporary password was emailed"
            : "Approved — email did not go out, share the temporary password shown below",
        );
      } else {
        toast.success(decision === "approved" ? "Approved — their store is live" : "Application declined");
      }
      void queryClient.invalidateQueries({ queryKey: ["seller-applications"] });
    } finally {
      setBusy(null);
    }
  }

  if (data && !data.admin) return <div className="p-8 text-sm">This page is for KnL admins.</div>;

  const applications = data?.applications ?? [];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-xl font-semibold">Seller applications</h1>
      <p className="text-xs text-muted-foreground">
        Approving a seller creates their storefront and lets them buy combos.
      </p>

      {!applications.length ? (
        <p className="mt-8 text-sm text-muted-foreground">No applications yet.</p>
      ) : (
        <div className="mt-6 space-y-3">
          {applications.map((app) => (
            <article key={app.id} className="rounded-[4px] border border-border p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{app.business_name}</h2>
                <span className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                  {app.status}
                </span>
              </div>
              <dl className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                <div>Contact: {app.full_name}</div>
                <div>Email: {app.email}</div>
                <div>Phone: {app.phone}</div>
                <div>Where: {[app.city, app.region].filter(Boolean).join(", ")}</div>
                <div>Sells: {app.category || "—"}</div>
                <div>Industry: {app.industry || "—"}</div>
                <div>Store: {app.wants_store ? `Yes — ${app.store_plan || "plan not chosen"} plan` : "No store (Business OS only)"}</div>
                {app.document_url ? (
                  <div>
                    <a href={app.document_url} target="_blank" rel="noreferrer" className="underline">
                      View document
                    </a>
                  </div>
                ) : null}
              </dl>
              {app.about ? <p className="mt-2 text-xs">{app.about}</p> : null}

              {app.status === "pending" ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button size="sm" disabled={busy === app.id} onClick={() => decide(app.id, "approved")}>
                    Approve
                  </Button>
                  <Input
                    placeholder="Reason (if declining)"
                    className="h-9 w-56"
                    value={reasons[app.id] ?? ""}
                    onChange={(e) => setReasons({ ...reasons, [app.id]: e.target.value })}
                  />
                  <Button size="sm" variant="ghost" disabled={busy === app.id} onClick={() => decide(app.id, "declined")}>
                    Decline
                  </Button>
                </div>
              ) : null}
              {app.status === "declined" ? (
                <div className="mt-3">
                  <Button size="sm" disabled={busy === app.id} onClick={() => decide(app.id, "approved")}>
                    Reactivate &amp; approve
                  </Button>
                </div>
              ) : null}
              {issued[app.id] ? (
                <div className="mt-3 rounded-[4px] border border-border bg-muted/40 p-3 text-xs">
                  <p className="font-semibold">Temporary password issued</p>
                  <p className="mt-1 font-mono text-sm">{issued[app.id]!.password}</p>
                  <p className="mt-1 text-muted-foreground">
                    {issued[app.id]!.emailed
                      ? "Emailed to the seller. They must change it after first sign-in."
                      : "The email could not be sent — share this with the seller yourself."}
                  </p>
                  <button
                    type="button"
                    className="mt-2 underline"
                    onClick={() => {
                      void navigator.clipboard.writeText(issued[app.id]!.password);
                      toast.success("Password copied");
                    }}
                  >
                    Copy password
                  </button>
                </div>
              ) : null}
              {app.decline_reason ? (
                <p className="mt-2 text-xs text-muted-foreground">Reason: {app.decline_reason}</p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
