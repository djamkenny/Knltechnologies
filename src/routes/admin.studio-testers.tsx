import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  adjustStudioCredits, inviteStudioTester, listStudioCreditsAdmin, listStudioRequests, reviewStudioPurchase, listStudioTesters, reviewStudioRequest, setStudioTesterStatus,
} from "@/lib/studio-access.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/studio-testers")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Studio testers — KnL Admin" },
      { name: "description", content: "Manage people who want to try KNL Studio: requests, invites and testers." },
      { property: "og:title", content: "Studio testers — KnL Admin" },
      { property: "og:description", content: "Manage KNL Studio trial requests and testers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: TestersPage,
});

const micro = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground";
type Tab = "requests" | "active" | "invited" | "suspended" | "handled" | "payments";

function TestersPage() {
  const qc = useQueryClient();
  const list = useServerFn(listStudioTesters);
  const listReq = useServerFn(listStudioRequests);
  const invite = useServerFn(inviteStudioTester);
  const review = useServerFn(reviewStudioRequest);
  const setStatus = useServerFn(setStudioTesterStatus);
  const listCredits = useServerFn(listStudioCreditsAdmin);
  const reviewPay = useServerFn(reviewStudioPurchase);
  const adjust = useServerFn(adjustStudioCredits);
  const credits = useQuery({ queryKey: ["studio-credits-admin"], queryFn: () => listCredits(), refetchInterval: 30000 });
  const [email, setEmail] = useState("");
  const [tab, setTab] = useState<Tab>("requests");
  const [q, setQ] = useState("");
  const testers = useQuery({ queryKey: ["studio-testers"], queryFn: () => list(), refetchInterval: 30000 });
  const requests = useQuery({ queryKey: ["studio-requests"], queryFn: () => listReq(), refetchInterval: 30000 });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["studio-testers"] }); void qc.invalidateQueries({ queryKey: ["studio-requests"] }); void qc.invalidateQueries({ queryKey: ["studio-credits-admin"] }); };
  async function addCredits(userId: string, email: string) {
    const v = window.prompt(`Credits to add for ${email} (use a minus sign to remove):`, "100");
    const amount = Number(v);
    if (!v || !Number.isInteger(amount) || amount === 0) return;
    const r = await adjust({ data: { userId, amount, reason: amount > 0 ? "Added by KnL" : "Removed by KnL" } });
    if (r.ok) { toast.success("Credits updated"); refresh(); } else toast.error(r.error ?? "Failed");
  }

  const send = useMutation({
    mutationFn: () => invite({ data: { email, origin: window.location.origin } }),
    onSuccess: (r) => {
      if (!r.ok) { toast.error(r.error ?? "Invite failed"); return; }
      toast.success(`Invite sent to ${email}`); setEmail(""); refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });
  const decide = useMutation({
    mutationFn: (v: { id: string; action: "approve" | "decline" }) => review({ data: { ...v, origin: window.location.origin } }),
    onSuccess: (r, v) => { if (!r.ok) { toast.error(r.error ?? "Failed"); return; } toast.success(v.action === "approve" ? "Approved — invite emailed" : "Request declined"); refresh(); },
    onError: (e) => toast.error((e as Error).message),
  });
  const change = useMutation({
    mutationFn: (v: { userId: string; status: "active" | "suspended" | "removed" }) => setStatus({ data: v }),
    onSuccess: refresh,
  });

  const t = testers.data ?? [];
  const r = requests.data ?? [];
  const pending = r.filter((x) => x.status === "pending");
  const handled = r.filter((x) => x.status !== "pending");
  const byStatus = (s: string) => t.filter((x) => x.status === s);
  const totals = t.reduce((a, x) => ({ frames: a.frames + x.usage.frames, videos: a.videos + x.usage.videos }), { frames: 0, videos: 0 });
  const match = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());

  const tabs: { id: Tab; label: string; n: number }[] = [
    { id: "requests", label: "Requests", n: pending.length },
    { id: "active", label: "Active", n: byStatus("active").length },
    { id: "invited", label: "Invited", n: byStatus("invited").length },
    { id: "suspended", label: "Suspended", n: byStatus("suspended").length },
    { id: "handled", label: "Handled requests", n: handled.length },
    { id: "payments", label: "Credit payments", n: (credits.data?.purchases ?? []).filter((p) => p.status === "pending" && p.method === "manual").length },
  ];
  const testerRows = useMemo(() => (tab === "active" || tab === "invited" || tab === "suspended" ? t.filter((x) => x.status === tab && match(x.email)) : []), [t, tab, q]);
  const reqRows = (tab === "requests" ? pending : tab === "handled" ? handled : []).filter((x) => match(`${x.name} ${x.email}`));

  const signupLink = typeof window !== "undefined" ? `${window.location.origin}/studio` : "/studio";

  return (
    <div className="space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={micro}>KNL Studio</p>
          <h1 className="mt-1 text-xl font-semibold">Studio testers</h1>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            Review people who want to try Studio, invite them, and manage their access. Testers use their own Gemini or OpenAI keys, so your AI credits are never used.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(signupLink); toast.success("Request link copied — share it on WhatsApp or social"); }}>
          Copy request link
        </Button>
      </header>

      <section className="grid grid-cols-2 gap-2 md:grid-cols-6">
        {[
          ["Waiting requests", pending.length],
          ["Active testers", byStatus("active").length],
          ["Invited, not joined", byStatus("invited").length],
          ["Frames · 30d", totals.frames],
          ["Clips · 30d", totals.videos],
          ["Credit sales (USD)", `$${(credits.data?.salesUsd ?? 0).toFixed(2)}`],
        ].map(([l, v]) => (
          <div key={l as string} className="panel p-3">
            <p className={micro}>{l}</p>
            <p className="tabular mt-1 text-lg font-semibold">{v}</p>
          </div>
        ))}
      </section>

      <form className="panel flex flex-wrap items-end gap-2 p-3" onSubmit={(e) => { e.preventDefault(); if (email) send.mutate(); }}>
        <label className="min-w-[240px] flex-1 space-y-1">
          <span className={micro}>Invite directly by email</span>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tester@example.com" />
        </label>
        <Button type="submit" disabled={send.isPending}>{send.isPending ? "Sending…" : "Send invite"}</Button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {tabs.map((x) => (
            <button key={x.id} type="button" onClick={() => setTab(x.id)}
              className={cn("border px-2.5 py-1 text-[11px] uppercase tracking-[0.1em]", tab === x.id ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground")}>
              {x.label} <span className="tabular">{x.n}</span>
            </button>
          ))}
        </div>
        <Input className="ml-auto h-8 max-w-[240px] text-xs" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {testers.error || requests.error ? <p className="text-sm text-destructive">{((testers.error ?? requests.error) as Error).message}</p> : null}

      {tab === "payments" ? (
        <section className="panel overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className={`border-b border-border ${micro}`}>
              <tr>
                <th className="px-3 py-2 font-medium">User</th>
                <th className="px-3 py-2 font-medium">Pack</th>
                <th className="px-3 py-2 font-medium">Method / reference</th>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {(credits.data?.purchases ?? []).filter((p) => match(p.email ?? "")).map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-2 font-medium">{p.email}</td>
                  <td className="tabular px-3 py-2">{p.credits} cr · ${p.amount}</td>
                  <td className="px-3 py-2">{p.method === "manual" ? `Transfer · ${p.note ?? ""}` : "Card (online)"}</td>
                  <td className="tabular px-3 py-2">{new Date(p.created_at).toLocaleDateString()}</td>
                  <td className="px-3 py-2 text-right">
                    {p.status === "pending" && p.method === "manual" ? (
                      <div className="flex justify-end gap-1">
                        <Button size="sm" onClick={() => void reviewPay({ data: { id: p.id, action: "confirm" } }).then(() => { toast.success("Credits added"); refresh(); })}>Confirm</Button>
                        <Button size="sm" variant="ghost" onClick={() => void reviewPay({ data: { id: p.id, action: "decline" } }).then(refresh)}>Decline</Button>
                      </div>
                    ) : <span className="uppercase tracking-[0.1em]">{p.status}</span>}
                  </td>
                </tr>
              ))}
              {!(credits.data?.purchases ?? []).length ? <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">No credit payments yet.</td></tr> : null}
            </tbody>
          </table>
        </section>
      ) : tab === "requests" || tab === "handled" ? (
        <section className="panel overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className={`border-b border-border ${micro}`}>
              <tr>
                <th className="px-3 py-2 font-medium">Person</th>
                <th className="px-3 py-2 font-medium">Contact</th>
                <th className="px-3 py-2 font-medium">What they want to create</th>
                <th className="px-3 py-2 font-medium">Sent</th>
                <th className="px-3 py-2 font-medium text-right">{tab === "requests" ? "Actions" : "Outcome"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {requests.isLoading ? <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">Loading…</td></tr> : null}
              {reqRows.map((x) => (
                <tr key={x.id} className="align-top">
                  <td className="px-3 py-2">
                    <div className="font-medium">{x.name}</div>
                    {x.applicant_type ? <div className={micro}>{({ creator: "Content creator", business: "Business", agency: "Agency", filmmaker: "Filmmaker", other: "Other" } as Record<string, string>)[x.applicant_type] ?? x.applicant_type}</div> : null}
                    {x.organization ? <div>{x.organization}</div> : null}
                    {x.business_type ? <div className="text-muted-foreground">{x.business_type}</div> : null}
                    {x.location ? <div className="text-muted-foreground">{x.location}</div> : null}
                  </td>
                  <td className="px-3 py-2">
                    <div>{x.email}</div>
                    {x.phone ? <a className="text-muted-foreground underline" href={`https://wa.me/${x.phone.replace(/\D/g, "").replace(/^0/, "233")}`} target="_blank" rel="noreferrer">{x.phone}</a> : null}
                    {x.social_links ? <div className="mt-1 max-w-[220px] break-words text-muted-foreground">{x.social_links}</div> : null}
                  </td>
                  <td className="max-w-[340px] space-y-1 px-3 py-2 text-muted-foreground">
                    {x.content_types ? <div className="text-foreground">{x.content_types}</div> : null}
                    <div>{x.use_case || "—"}</div>
                    {x.audience_size || x.experience ? <div className="tabular">Audience: {x.audience_size || "—"} · Experience: {x.experience || "—"}</div> : null}
                    {x.referral ? <div>Heard via: {x.referral}</div> : null}
                  </td>
                  <td className="tabular px-3 py-2">{new Date(x.created_at).toLocaleDateString()}</td>
                  <td className="px-3 py-2 text-right">
                    {x.status === "pending" ? (
                      <div className="flex justify-end gap-1">
                        <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ id: x.id, action: "approve" })}>Approve & invite</Button>
                        <Button size="sm" variant="ghost" disabled={decide.isPending} onClick={() => decide.mutate({ id: x.id, action: "decline" })}>Decline</Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-2">
                        <span className="uppercase tracking-[0.1em]">{x.status}</span>
                        {x.status === "declined" ? <Button size="sm" variant="outline" onClick={() => decide.mutate({ id: x.id, action: "approve" })}>Approve</Button> : null}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!requests.isLoading && !reqRows.length ? <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">{tab === "requests" ? "No requests waiting." : "Nothing handled yet."}</td></tr> : null}
            </tbody>
          </table>
        </section>
      ) : (
        <section className="panel overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className={`border-b border-border ${micro}`}>
              <tr>
                <th className="px-3 py-2 font-medium">Tester</th>
                <th className="px-3 py-2 font-medium">Since</th>
                <th className="px-3 py-2 font-medium">AI keys</th>
                <th className="px-3 py-2 font-medium">Credits</th>
                <th className="px-3 py-2 font-medium">30 days: plans / frames / clips / failed</th>
                <th className="px-3 py-2 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {testers.isLoading ? <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">Loading…</td></tr> : null}
              {testerRows.map((m) => (
                <tr key={m.user_id}>
                  <td className="px-3 py-2 font-medium">{m.email}</td>
                  <td className="tabular px-3 py-2">{m.created_at ? new Date(m.created_at).toLocaleDateString() : "—"}</td>
                  <td className="px-3 py-2">{m.keys.length ? m.keys.join(", ") : <span className="text-muted-foreground">None yet</span>}</td>
                  <td className="tabular px-3 py-2">{credits.data?.wallets[m.user_id] ?? 0}</td>
                  <td className="tabular px-3 py-2">{m.usage.plans} / {m.usage.frames} / {m.usage.videos} / {m.usage.failures}</td>
                  <td className="px-3 py-2 text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="outline" onClick={() => void addCredits(m.user_id, m.email)}>Credits</Button>
                      {m.status === "invited" ? <Button size="sm" variant="outline" onClick={() => invite({ data: { email: m.email, origin: window.location.origin } }).then((res) => res.ok ? toast.success("Invite re-sent") : toast.error(res.error ?? "Failed"))}>Resend invite</Button> : null}
                      {m.status === "suspended"
                        ? <Button size="sm" variant="outline" onClick={() => change.mutate({ userId: m.user_id, status: "active" })}>Restore</Button>
                        : <Button size="sm" variant="outline" onClick={() => change.mutate({ userId: m.user_id, status: "suspended" })}>Suspend</Button>}
                      <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Remove Studio access for ${m.email}?`)) change.mutate({ userId: m.user_id, status: "removed" }); }}>Remove</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {!testers.isLoading && !testerRows.length ? <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">No one here yet.</td></tr> : null}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
