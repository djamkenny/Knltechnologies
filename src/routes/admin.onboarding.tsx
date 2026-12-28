import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listPartners } from "@/lib/partners.functions";
import {
  issueEngineAccess,
  listEngineAccess,
  listIssuedPasswords,
  resetEngineAccessPassword,
  revokeEngineAccess,
  setEngineAccessStatus,
  type EngineAccessRecord,
  type IssuedPassword,
} from "@/lib/engine-access.functions";
import { Input } from "@/components/ui/input";
import {
  listOnboarding,
  setManagementMode,
  setTaskStatus,
  type OnboardingTask,
} from "@/lib/knl.functions";
import {
  managementModes,
  onboardingPhases,
  statusTone,
  taskStatuses,
} from "@/lib/knl-business";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/onboarding")({
  head: () => ({
    meta: [
      { title: "Partner onboarding — KnL Admin" },
      {
        name: "description",
        content:
          "Work every client through plan scoping, engine deployment and launch, and set who operates the engine day to day.",
      },
      { property: "og:title", content: "Partner onboarding — KnL Admin" },
      {
        property: "og:description",
        content: "Onboarding checklists and management mode for every KnL engine deployment.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async () => {
    const [partners, tasks, access] = await Promise.all([
      listPartners(),
      listOnboarding(),
      listEngineAccess(),
    ]);
    return { partners, tasks, access };
  },
  component: OnboardingPage,
});

function OnboardingPage() {
  const { partners, tasks, access } = Route.useLoaderData();
  const router = useRouter();
  const setStatus = useServerFn(setTaskStatus);
  const setMode = useServerFn(setManagementMode);
  const refresh = () => void router.invalidate();

  return (
    <div className="space-y-6 p-5 md:p-8">
      <header>
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Delivery
        </p>
        <h1 className="mt-1.5 text-lg font-semibold tracking-tight">Partner onboarding</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Every deployment runs the same three phases. Set whether KnL operates the engine or the
          partner does.
        </p>
      </header>

      {partners.map(({ partner }) => {
        const own = tasks.filter((t) => t.partner_id === partner.id);
        const done = own.filter((t) => t.status === "done").length;
        return (
          <section key={partner.id} className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-semibold tracking-tight">{partner.name}</h2>
                <p className="tabular text-[11px] text-muted-foreground">
                  {done} / {own.length} steps complete · plan {partner.plan}
                </p>
              </div>
              <div className="flex gap-1.5">
                {managementModes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    title={m.note}
                    onClick={() =>
                      void setMode({
                        data: {
                          partner_id: partner.id,
                          management_mode: m.id as "knl_managed" | "self_managed",
                        },
                      }).then((r) => {
                        if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                        refresh();
                      })
                    }
                    className={cn(
                      "border px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] transition-colors",
                      partner.management_mode === m.id
                        ? "border-primary/50 bg-tier1-soft text-foreground"
                        : "border-border text-muted-foreground hover:border-primary/40",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {own.length === 0 ? (
              <p className="pt-4 text-xs text-muted-foreground">
                No checklist yet — created automatically when a prospect is converted.
              </p>
            ) : (
              onboardingPhases.map((phase) => {
                const rows = own.filter((t) => t.phase === phase.id);
                if (rows.length === 0) return null;
                return (
                  <div key={phase.id} className="pt-4">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      {phase.label}
                    </p>
                    <div className="mt-2 divide-y divide-border/70 border-y border-border/70">
                      {rows.map((t) => (
                        <TaskRow
                          key={t.id}
                          task={t}
                          onStatus={(status) =>
                            void setStatus({ data: { id: t.id, status } }).then((r) => {
                              if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                              refresh();
                            })
                          }
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}

            <AccessPanel
              partnerId={partner.id}
              defaultEmail={partner.contact_email ?? ""}
              defaultName={partner.contact_name ?? ""}
              ready={own.length > 0 && done === own.length}
              rows={access.filter((a) => a.partner_id === partner.id)}
              onChanged={refresh}
            />
          </section>
        );
      })}
    </div>
  );
}

function AccessPanel({
  partnerId,
  defaultEmail,
  defaultName,
  ready,
  rows,
  onChanged,
}: {
  partnerId: string;
  defaultEmail: string;
  defaultName: string;
  ready: boolean;
  rows: EngineAccessRecord[];
  onChanged: () => void;
}) {
  const issue = useServerFn(issueEngineAccess);
  const setStatus = useServerFn(setEngineAccessStatus);
  const revoke = useServerFn(revokeEngineAccess);
  const listPasswords = useServerFn(listIssuedPasswords);
  const resetPassword = useServerFn(resetEngineAccessPassword);
  const [email, setEmail] = useState(defaultEmail);
  const [name, setName] = useState(defaultName);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<{ email: string; password: string } | null>(null);
  const [history, setHistory] = useState<IssuedPassword[] | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = () => {
    setLoadingHistory(true);
    void listPasswords({ data: { partner_id: partnerId } })
      .then((rows) => setHistory(rows))
      .catch(() => toast.error("Could not load the saved passwords"))
      .finally(() => setLoadingHistory(false));
  };

  return (
    <div className="mt-5 border-t border-border pt-4">
      <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        Engine access
      </p>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {ready
          ? "Onboarding complete — issue the login and hand the one-time password over."
          : "Logins can be issued at any point, but usually after launch is signed off."}
      </p>

      {rows.length > 0 ? (
        <div className="mt-3 divide-y divide-border/70 border-y border-border/70">
          {rows.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="tabular text-[13px]">{a.email}</p>
                <p className="text-[11px] text-muted-foreground">
                  {a.contact_name ?? "—"} · {a.role.replace("_", " ")}
                </p>
              </div>
              <div className="flex gap-1">
                {(["invited", "active", "suspended"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() =>
                      void setStatus({ data: { id: a.id, status: s } }).then((r) => {
                        if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                        onChanged();
                      })
                    }
                    className={cn(
                      "border px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] transition-colors",
                      a.status === s
                        ? "border-primary/50 bg-tier1-soft text-foreground"
                        : "border-transparent text-muted-foreground hover:border-border",
                    )}
                  >
                    {s}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    void resetPassword({ data: { id: a.id, password: null } }).then((r) => {
                      if (!r.ok || !r.password) { toast.error(r.error ?? "Failed"); return; }
                      setIssued({ email: a.email, password: r.password });
                      if (history) loadHistory();
                      onChanged();
                    })
                  }
                  className="border border-transparent px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                >
                  new password
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void revoke({ data: { id: a.id } }).then((r) => {
                      if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                      onChanged();
                    })
                  }
                  className="border border-transparent px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
                >
                  revoke
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {issued ? (
        <div className="mt-3 border border-primary/40 bg-tier1-soft p-3">
          <p className="text-[11px] uppercase tracking-[0.12em] text-tier1">
            Password — saved to this account's record
          </p>
          <p className="tabular mt-1 text-sm">{issued.email}</p>
          <p className="tabular text-sm font-semibold">{issued.password}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(issued.password)}
              className="border border-border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em]"
            >
              Copy
            </button>
            <button
              type="button"
              onClick={() => setIssued(null)}
              className="border border-border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em]"
            >
              Done
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-3">
        <button
          type="button"
          onClick={() => (history ? setHistory(null) : loadHistory())}
          className="border border-border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
        >
          {loadingHistory
            ? "Loading…"
            : history
              ? "Hide saved passwords"
              : "Show saved passwords"}
        </button>
        {history ? (
          history.length === 0 ? (
            <p className="mt-2 text-[11px] text-muted-foreground">
              No passwords saved for this account yet.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-border/70 border-y border-border/70">
              {history.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="tabular text-[12px]">{p.email}</p>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {p.label} · {new Date(p.created_at).toLocaleString()}
                    </p>
                  </div>
                  <p className="tabular text-[12px] font-semibold">{p.password}</p>
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard.writeText(p.password)}
                    className="border border-border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground"
                  >
                    copy
                  </button>
                </div>
              ))}
            </div>
          )
        ) : null}
      </div>


      <form
        className="mt-3 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!email) { toast.error("Add the contact's email"); return; }
          if (password && password.trim().length < 8) {
            toast.error("A password you set must be at least 8 characters");
            return;
          }
          setBusy(true);
          void issue({
            data: {
              partner_id: partnerId,
              email,
              contact_name: name || null,
              role: "partner_operator",
              password: password.trim() || null,
            },
          })
            .then((r) => {
              if (!r.ok || !r.password) { toast.error(r.error ?? "Failed"); return; }
              setIssued({ email, password: r.password });
              setPassword("");
              if (history) loadHistory();
              onChanged();
            })
            .finally(() => setBusy(false));
        }}
      >
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Contact email"
          className="h-8 w-56 text-xs"
        />
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contact name"
          className="h-8 w-44 text-xs"
        />
        <Input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (optional)"
          className="h-8 w-44 text-xs"
        />
        <button
          type="submit"
          disabled={busy}
          className="border border-primary/50 px-3 py-1 text-[10px] uppercase tracking-[0.12em] transition-colors hover:bg-tier1-soft disabled:opacity-50"
        >
          {busy ? "Issuing…" : "Issue engine login"}
        </button>
      </form>
    </div>
  );
}

function TaskRow({
  task,
  onStatus,
}: {
  task: OnboardingTask;
  onStatus: (status: "pending" | "in_progress" | "done" | "blocked") => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className={cn("text-[13px]", task.status === "done" && "text-muted-foreground line-through")}>
          {task.title}
        </p>
        {task.detail ? (
          <p className="text-[11px] text-muted-foreground">{task.detail}</p>
        ) : null}
      </div>
      <div className="flex gap-1">
        {taskStatuses.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onStatus(s)}
            className={cn(
              "border px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] transition-colors",
              task.status === s
                ? cn("border-primary/50 bg-tier1-soft", statusTone[s])
                : "border-transparent text-muted-foreground hover:border-border",
            )}
          >
            {s.replace("_", " ")}
          </button>
        ))}
      </div>
    </div>
  );
}
