import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  automationStatusLabel,
  automationTone,
  stageLabel,
  type ContentEvent,
} from "@/lib/content-brief";
import { listContentEvents, reviewDraft, type ContentItem } from "@/lib/content.functions";
import { cn } from "@/lib/utils";

const toneClass: Record<string, string> = {
  idle: "text-muted-foreground border-border",
  active: "text-amber-600 border-amber-500/50",
  done: "text-emerald-600 border-emerald-500/50",
  error: "text-destructive border-destructive/50",
};

/** Small pipeline status chip used on board cards and draft rows. */
export function PipelineChip({ item }: { item: ContentItem }) {
  const tone = automationTone[item.automation_status] ?? "idle";
  return (
    <span
      className={cn(
        "tabular inline-flex items-center gap-1 border px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em]",
        toneClass[tone],
      )}
    >
      {automationStatusLabel[item.automation_status] ?? item.automation_status}
    </span>
  );
}

/** Automation event timeline for one content piece. */
export function TimelineDialog({
  item,
  onClose,
}: {
  item: ContentItem | null;
  onClose: () => void;
}) {
  const load = useServerFn(listContentEvents);
  const [events, setEvents] = useState<ContentEvent[] | null>(null);

  useEffect(() => {
    if (!item) return;
    setEvents(null);
    void (async () => {
      try {
        setEvents((await load({ data: { id: item.id } })) as ContentEvent[]);
      } catch {
        setEvents([]);
      }
    })();
  }, [item, load]);

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base">Automation timeline</DialogTitle>
          <DialogDescription>{item?.title}</DialogDescription>
        </DialogHeader>
        {item && (
          <div className="tabular border border-border px-3 py-2 text-[11px] text-muted-foreground">
            Status: {automationStatusLabel[item.automation_status] ?? item.automation_status}
            {item.automation_run_id ? ` · run ${item.automation_run_id}` : ""}
            {item.dispatched_at
              ? ` · sent ${new Date(item.dispatched_at).toLocaleString()}`
              : ""}
          </div>
        )}
        {item?.automation_error && (
          <p className="border border-destructive/40 px-3 py-2 text-[11px] text-destructive">
            {item.automation_error}
          </p>
        )}
        <ol className="max-h-[45vh] space-y-0 overflow-auto border-l border-border pl-4">
          {events === null && (
            <li className="py-2 text-[11px] text-muted-foreground">loading…</li>
          )}
          {events?.length === 0 && (
            <li className="py-2 text-[11px] text-muted-foreground">
              No pipeline activity recorded yet.
            </li>
          )}
          {events?.map((e) => (
            <li key={e.id} className="relative py-2">
              <span
                className={cn(
                  "absolute -left-[21px] top-3.5 size-1.5 rounded-full",
                  e.level === "error" ? "bg-destructive" : "bg-foreground",
                )}
              />
              <p className="tabular text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {stageLabel(e.stage)} · {new Date(e.created_at).toLocaleString()}
              </p>
              <p
                className={cn(
                  "text-[12px]",
                  e.level === "error" ? "text-destructive" : "text-foreground",
                )}
              >
                {e.message}
              </p>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}

/** Drafts returned by the pipeline: read, edit and approve before final. */
export function DraftsView({
  items,
  accountName,
  onRefresh,
  onTimeline,
  onRetry,
  retrying,
}: {
  items: ContentItem[];
  accountName: (id: string | null) => string;
  onRefresh: () => void;
  onTimeline: (item: ContentItem) => void;
  onRetry: (item: ContentItem) => void;
  retrying: string | null;
}) {
  const save = useServerFn(reviewDraft);
  const [openId, setOpenId] = useState<string | null>(null);
  const [bodies, setBodies] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const bodyOf = (item: ContentItem) => bodies[item.id] ?? item.body ?? "";

  const run = async (item: ContentItem, approve: boolean) => {
    setBusy(item.id);
    try {
      const res = (await save({
        data: { id: item.id, body: bodyOf(item), approve },
      })) as { ok: boolean; error: string | null };
      if (!res.ok) toast.error(res.error ?? "Could not save the draft");
      else {
        toast.success(approve ? "Draft approved" : "Draft saved");
        onRefresh();
      }
    } finally {
      setBusy(null);
    }
  };

  if (items.length === 0) {
    return (
      <div className="panel mt-4 p-8 text-center text-sm text-muted-foreground">
        No drafts yet. Submit an idea to the pipeline and returned drafts land here.
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      {items.map((item) => {
        const failed = item.automation_status === "failed";
        const open = openId === item.id;
        return (
          <article key={item.id} className="panel p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium">{item.title}</h3>
                <p className="tabular mt-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {accountName(item.partner_id)}
                  {item.approved_at
                    ? ` · approved ${new Date(item.approved_at).toLocaleDateString()}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PipelineChip item={item} />
                <button
                  onClick={() => onTimeline(item)}
                  className="text-[11px] text-muted-foreground underline-offset-2 hover:underline"
                >
                  Timeline
                </button>
              </div>
            </div>

            {failed && (
              <div className="mt-3 border border-destructive/40 p-3">
                <p className="text-[11px] text-destructive">
                  {item.automation_error ?? "The pipeline did not complete this piece."}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  disabled={retrying === item.id}
                  onClick={() => onRetry(item)}
                >
                  {retrying === item.id ? "Retrying…" : "Retry submission"}
                </Button>
              </div>
            )}

            {item.body ? (
              <>
                {open ? (
                  <Textarea
                    className="mt-3 font-mono text-[12px]"
                    rows={16}
                    value={bodyOf(item)}
                    onChange={(e) => setBodies({ ...bodies, [item.id]: e.target.value })}
                  />
                ) : (
                  <p className="mt-3 line-clamp-5 whitespace-pre-wrap text-[12px] text-muted-foreground">
                    {item.body}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setOpenId(open ? null : item.id)}>
                    {open ? "Close editor" : "Edit draft"}
                  </Button>
                  {open && (
                    <Button size="sm" variant="outline" disabled={busy === item.id} onClick={() => void run(item, false)}>
                      Save changes
                    </Button>
                  )}
                  <Button
                    size="sm"
                    disabled={busy === item.id || !!item.approved_at}
                    onClick={() => void run(item, true)}
                  >
                    {item.approved_at ? "Approved" : busy === item.id ? "Working…" : "Approve as final"}
                  </Button>
                </div>
              </>
            ) : (
              !failed && (
                <p className="mt-3 text-[11px] text-muted-foreground">
                  Waiting for the automated pipeline to return the generated content…
                </p>
              )
            )}
          </article>
        );
      })}
    </div>
  );
}
