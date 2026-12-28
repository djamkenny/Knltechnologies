import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowRight, Plus, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getRecruitData, type Rec } from "@/lib/recruit.functions";
import { listAgencyDocuments } from "@/lib/hr-operations.functions";
import { getHrHome, saveHrTask } from "@/lib/hr.functions";
import { hrPresets, hrRecordTypes, hrStatus, type HrRecordType } from "@/lib/hr";

export type HrHome = Awaited<ReturnType<typeof getHrHome>>;
type InitialRecord = {
  entityType: Exclude<HrRecordType, "general">;
  entityId: string;
  recordLabel: string;
};
const input = "mt-1 h-10 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";
const card = "rounded-lg border border-shop-line bg-shop-surface p-4";

export function AssignmentDialog({
  home,
  initial,
  onClose,
}: {
  home: HrHome;
  initial?: InitialRecord;
  onClose: () => void;
}) {
  const activeMembers = home.members.filter((m) => m.active);
  const first = activeMembers[0]?.id ?? "";
  const [memberId, setMemberId] = useState(first);
  const [entityType, setEntityType] = useState<HrRecordType>(initial?.entityType ?? "general");
  const [entityId, setEntityId] = useState(initial?.entityId ?? "");
  const [title, setTitle] = useState(initial ? `Work on ${initial.recordLabel}` : "");
  const [preset, setPreset] = useState("");
  const [base, setBase] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<"low" | "normal" | "high">("normal");
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveHrTask);
  const getRecords = useServerFn(getRecruitData);
  const getDocuments = useServerFn(listAgencyDocuments);
  const qc = useQueryClient();
  const records = useQuery({
    queryKey: ["recruit"],
    queryFn: () => getRecords(),
    enabled: !initial,
  });
  const documents = useQuery({
    queryKey: ["hr-documents"],
    queryFn: () => getDocuments(),
    enabled: !initial && entityType === "documents",
  });
  const member = activeMembers.find((m) => m.id === memberId);
  const presets = member ? hrPresets[member.role] : [];
  const options = recordOptions(entityType, records.data, documents.data);
  const selectedLabel = initial?.recordLabel ?? options.find((r) => r.id === entityId)?.label ?? "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId) {
      toast.error("Add an active team member first.");
      return;
    }
    if (entityType !== "general" && !entityId) {
      toast.error("Choose the record to assign.");
      return;
    }
    const fullInstructions = [base, instructions.trim()]
      .filter(Boolean)
      .join("\n\nExtra instructions: ");
    if (!fullInstructions) {
      toast.error("Add clear instructions for the assigned person.");
      return;
    }
    setBusy(true);
    try {
      await save({
        data: {
          member_id: memberId,
          title: title.trim(),
          preset: preset || null,
          instructions: fullInstructions,
          due_date: dueDate || null,
          priority,
          entity_type: entityType,
          entity_id: entityType === "general" ? null : entityId,
          record_label: entityType === "general" ? null : selectedLabel,
        },
      });
      await qc.invalidateQueries({ queryKey: ["hr-home"] });
      toast.success(`${title.trim()} sent to ${member?.name ?? "the team member"}.`);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the assignment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-3"
      role="dialog"
      aria-label="Assign work"
    >
      <form
        onSubmit={(e) => void submit(e)}
        className={cn(card, "grid max-h-[92vh] w-full max-w-2xl gap-4 overflow-y-auto")}
      >
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">
            New assignment
          </p>
          <h2 className="mt-1 font-shop-display text-2xl font-bold">
            Send work with clear instructions
          </h2>
          <p className="mt-1 text-sm text-shop-muted">
            The person sees this in My tasks. You will see their status and latest progress here.
          </p>
        </div>
        <label className="text-sm font-semibold">
          1 · Team member
          <select
            required
            className={input}
            value={memberId}
            onChange={(e) => {
              setMemberId(e.target.value);
              setPreset("");
              setBase("");
            }}
          >
            {activeMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.role}
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            2 · What are you sending?
            <select
              className={input}
              value={entityType}
              disabled={!!initial}
              onChange={(e) => {
                setEntityType(e.target.value as HrRecordType);
                setEntityId("");
              }}
            >
              {hrRecordTypes.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          {entityType !== "general" && (
            <label className="text-sm font-semibold">
              Record
              <select
                required
                className={input}
                value={entityId}
                disabled={!!initial}
                onChange={(e) => setEntityId(e.target.value)}
              >
                <option value="">Choose a record</option>
                {initial && <option value={initial.entityId}>{initial.recordLabel}</option>}
                {!initial &&
                  options.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
        {initial && (
          <p className="rounded-md bg-shop-soft px-3 py-2 text-sm">
            <span className="text-shop-muted">Assigned record:</span>{" "}
            <strong>{initial.recordLabel}</strong>
          </p>
        )}
        <div>
          <p className="text-sm font-semibold">
            3 · Ready-made instruction{" "}
            <span className="font-normal text-shop-muted">(optional)</span>
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {presets.map((p) => (
              <button
                type="button"
                key={p.key}
                onClick={() => {
                  setPreset(p.key);
                  setTitle(p.title);
                  setBase(p.text);
                }}
                className={cn(
                  "rounded-md border p-3 text-left",
                  preset === p.key ? "border-shop-coral bg-shop-coral/10" : "border-shop-line",
                )}
              >
                <p className="text-sm font-semibold">{p.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-shop-muted">{p.text}</p>
              </button>
            ))}
          </div>
        </div>
        <label className="text-sm font-semibold">
          Task title
          <input
            required
            maxLength={150}
            className={input}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Screen this candidate"
          />
        </label>
        {base && <p className="whitespace-pre-line rounded-md bg-shop-soft p-3 text-sm">{base}</p>}
        <label className="text-sm font-semibold">
          Instructions
          <textarea
            required={!base}
            maxLength={4000}
            className="mt-1 min-h-24 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder={
              base
                ? "Add any extra instructions (optional)"
                : "Explain exactly what to do and what result you expect"
            }
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Due date <span className="font-normal text-shop-muted">(optional)</span>
            <input
              type="date"
              className={input}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
          <label className="text-sm font-semibold">
            Priority
            <select
              className={input}
              value={priority}
              onChange={(e) => setPriority(e.target.value as "normal")}
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={busy || !activeMembers.length}
            className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90"
          >
            {busy ? "Sending…" : "Send assignment"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function recordOptions(
  kind: HrRecordType,
  data?: Awaited<ReturnType<typeof getRecruitData>>,
  documents?: Awaited<ReturnType<typeof listAgencyDocuments>>,
) {
  if (kind === "documents") return (documents ?? []).map((d) => ({ id: d.id, label: d.name }));
  if (kind === "general" || !data) return [];
  const rows = data[kind] as Rec[];
  return rows.map((r) => ({ id: r.id, label: String(r.name ?? r.title ?? "Untitled record") }));
}

export function RecordAssignment({
  home,
  entityType,
  entityId,
  recordLabel,
}: {
  home?: HrHome | undefined;
  entityType: Exclude<HrRecordType, "general">;
  entityId: string;
  recordLabel: string;
}) {
  const [assign, setAssign] = useState(false);
  if (!home) return null;
  const tasks = home.tasks.filter(
    (t) =>
      t.entity_type === entityType &&
      t.entity_id === entityId &&
      (home.me.role === "owner" || t.member_id === home.me.memberId),
  );
  const current = tasks.find((t) => t.status !== "approved") ?? tasks[0];
  const owner = home.me.role === "owner";
  if (!current && !owner) return null;
  const person = current
    ? (home.members.find((m) => m.id === current.member_id)?.name ?? "Former member")
    : null;
  return (
    <div className="min-w-40 max-w-64 text-xs">
      {current ? (
        <>
          <p className="font-semibold">{owner ? person : "Assigned to you"}</p>
          <p className="mt-0.5 text-shop-coral">{hrStatus[current.status] ?? current.status}</p>
          {current.progress_note && (
            <p className="mt-1 line-clamp-2 text-shop-muted">{current.progress_note}</p>
          )}
        </>
      ) : (
        <p className="text-shop-muted">Unassigned</p>
      )}
      {owner && (
        <Button
          className="mt-1 h-7 px-2 text-[11px]"
          size="sm"
          variant="outline"
          aria-label={`Assign ${recordLabel}`}
          onClick={() => setAssign(true)}
        >
          <Plus className="size-3" />
          {current ? "Assign again" : "Assign"}
        </Button>
      )}
      {assign && (
        <AssignmentDialog
          home={home}
          initial={{ entityType, entityId, recordLabel }}
          onClose={() => setAssign(false)}
        />
      )}
    </div>
  );
}

export function TeamActivity({ home }: { home: HrHome }) {
  if (home.me.role !== "owner") return null;
  const active = home.tasks.filter((t) => t.status !== "approved").slice(0, 3);
  return (
    <aside
      aria-label="Team activity"
      className="mb-4 rounded-lg border border-shop-line bg-shop-surface px-3 py-2"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-shop-muted">
          <UserRound className="size-4" />
          Team activity
        </p>
        {active.length ? (
          active.map((t) => (
            <div key={t.id} className="flex min-w-0 items-center gap-2 text-xs">
              <span className="font-semibold">
                {home.members.find((m) => m.id === t.member_id)?.name ?? "Former member"}
              </span>
              <span className="text-shop-coral">{hrStatus[t.status] ?? t.status}</span>
              <span className="max-w-56 truncate text-shop-muted">
                {t.progress_note || t.title}
              </span>
            </div>
          ))
        ) : (
          <p className="text-xs text-shop-muted">No open assignments.</p>
        )}
        <Link
          to="/hr"
          search={{ v: "tasks" }}
          className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-shop-coral"
        >
          View all
          <ArrowRight className="size-3" />
        </Link>
      </div>
    </aside>
  );
}
