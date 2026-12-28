import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createTaskUpload, listTaskFiles, saveTaskFile } from "@/lib/team-workspace.functions";
import { cn } from "@/lib/utils";

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
type Kind = "material" | "screenshot" | "audio" | "link" | "file";

/** Materials shared by admin and proof of work uploaded by the worker, for one task. */
export function TaskFiles({ taskId, mode }: { taskId: string; mode: "admin" | "worker" }) {
  const qc = useQueryClient();
  const list = useServerFn(listTaskFiles);
  const start = useServerFn(createTaskUpload);
  const save = useServerFn(saveTaskFile);
  const key = ["task-files", taskId];
  const { data = [], isLoading } = useQuery({ queryKey: key, queryFn: () => list({ data: { task_id: taskId } }) });
  const kinds: [Kind, string][] = mode === "admin"
    ? [["material", "Material / file"], ["link", "Link"]]
    : [["screenshot", "Screenshot"], ["audio", "Call recording"], ["file", "Other file"], ["link", "Link"]];
  const [kind, setKind] = useState<Kind>(kinds[0]![0]);
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const accept = kind === "screenshot" ? "image/*" : kind === "audio" ? "audio/*,.m4a,.mp3,.wav,.ogg,.aac,.amr" : undefined;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (kind === "link") {
        if (!link.trim()) throw new Error("Paste a link first.");
        await save({ data: { task_id: taskId, kind, link_url: link.trim(), note: note || undefined } });
      } else {
        if (!file) throw new Error("Choose a file first.");
        if (file.size > 100 * 1024 * 1024) throw new Error("Files must be under 100MB.");
        const { path, token } = await start({ data: { task_id: taskId, file_name: file.name } });
        const { error } = await supabase.storage.from("team-work").uploadToSignedUrl(path, token, file, file.type ? { contentType: file.type } : {});
        if (error) throw new Error("Upload failed. Try again.");
        await save({ data: { task_id: taskId, kind, storage_path: path, file_name: file.name, mime_type: file.type || undefined, note: note || undefined } });
      }
      toast.success("Added");
      setFile(null); setLink(""); setNote("");
      await qc.invalidateQueries({ queryKey: key });
    } catch (err) { toast.error(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setBusy(false); }
  }

  const materials = data.filter((f) => f.is_admin);
  const proof = data.filter((f) => !f.is_admin);

  return (
    <div className="mt-3 space-y-3 border-t border-border pt-3">
      {[["Materials from admin", materials], ["Work submitted", proof]].map(([title, rows]) => (
        <div key={title as string}>
          <p className={lbl}>{title as string} ({(rows as typeof data).length})</p>
          {isLoading ? <p className="text-xs text-muted-foreground">Loading…</p> : (rows as typeof data).length === 0 ? <p className="text-xs text-muted-foreground">Nothing yet.</p> : (
            <ul className="mt-1 space-y-2">
              {(rows as typeof data).map((f) => (
                <li key={f.id} className="border border-border p-2 text-sm">
                  <p className="text-[11px] text-muted-foreground">{f.kind === "audio" ? "Call recording" : f.kind} · {f.by} · {new Date(f.created_at).toLocaleString()}</p>
                  {f.note && <p className="mt-1 whitespace-pre-wrap">{f.note}</p>}
                  {f.url && (f.kind === "audio" || f.mime?.startsWith("audio/") ? <audio controls src={f.url} className="mt-1 w-full" /> :
                    f.mime?.startsWith("image/") ? <a href={f.url} target="_blank" rel="noreferrer"><img src={f.url} alt={f.file_name ?? "Screenshot"} className="mt-1 max-h-48 border border-border object-contain" /></a> :
                    <a href={f.url} target="_blank" rel="noreferrer" className="mt-1 block break-all underline">{f.file_name ?? f.url}</a>)}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      <form onSubmit={submit} className="space-y-2 border border-border p-2">
        <div className="flex flex-wrap gap-px border border-border bg-border">
          {kinds.map(([k, l]) => (
            <button type="button" key={k} onClick={() => { setKind(k); setFile(null); }} className={cn("flex-1 px-2 py-1 text-[10px] uppercase tracking-[0.12em]", kind === k ? "bg-foreground text-background" : "bg-background text-muted-foreground")}>{l}</button>
          ))}
        </div>
        {kind === "link"
          ? <input className="w-full border border-border bg-background px-2 py-1 text-sm" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
          : <input type="file" accept={accept} className="w-full text-xs" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}
        <textarea className="w-full border border-border bg-background px-2 py-1 text-sm" rows={2} placeholder={mode === "admin" ? "Instructions, captions, call script…" : "What did you do? Call summary…"} value={note} onChange={(e) => setNote(e.target.value)} />
        <button disabled={busy} className="border border-foreground bg-foreground px-3 py-1 text-[10px] uppercase tracking-[0.12em] text-background disabled:opacity-50">{busy ? "Uploading…" : mode === "admin" ? "Share with worker" : "Submit work"}</button>
      </form>
    </div>
  );
}
