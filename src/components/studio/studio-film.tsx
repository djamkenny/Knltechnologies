import { useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const box = "rounded-[2px] border border-studio-line bg-studio-panel p-3";
const lbl = "mb-1 block font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted";
const inp = "w-full rounded-[2px] border border-studio-line bg-studio-card px-2 py-1.5 text-xs outline-none focus:border-studio-cyan";

export interface FilmChapter { title: string; summary: string; continuity: string; written?: boolean }
export interface FilmOutlineState { approved: boolean; chapters: FilmChapter[] }

export interface ChapterStats { shots: number; framesApproved: number; rendered: number; failed: number }

/** Movie-length planning: outline → chapter scripts → chapter frames → chapter renders. */
export function FilmSection(props: {
  minutes: number; setMinutes: (m: number) => void;
  idea: string; setIdea: (s: string) => void;
  outline: FilmOutlineState | null; setOutline: (o: FilmOutlineState) => void;
  busy: string | null; seconds: number;
  stats: (chapter: number) => ChapterStats;
  onOutline: () => void; onWriteChapter: (i: number) => void; onFrames: (i: number) => void;
  onApproveFrames: (i: number) => void; onRender: (i: number) => void; onOpen: (i: number) => void;
}) {
  const { outline } = props;
  const shotsTotal = Math.round((props.minutes * 60) / props.seconds);
  const [editing, setEditing] = useState<number | null>(null);
  const patch = (i: number, p: Partial<FilmChapter>) => outline && props.setOutline({ approved: false, chapters: outline.chapters.map((c, k) => (k === i ? { ...c, ...p } : c)) });

  return (
    <div className="space-y-3 p-3 sm:p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">Film · movie-length production</p>
      <div className={cn(box, "grid gap-3 md:grid-cols-[minmax(0,1fr)_200px]")}>
        <label><span className={lbl}>Film idea — the people, place and situation stay exactly as you write them</span>
          <textarea rows={4} maxLength={3000} value={props.idea} onChange={(e) => props.setIdea(e.target.value)} className={inp} placeholder="A nurse at Korle Bu checks on a young boy before his surgery, and his mother arrives…" /></label>
        <div className="space-y-2">
          <label><span className={lbl}>Length: {props.minutes} min</span>
            <input type="range" min={1} max={20} value={props.minutes} onChange={(e) => props.setMinutes(Number(e.target.value))} className="studio-range w-full" /></label>
          <p className="text-[11px] text-studio-muted">≈ {Math.max(1, Math.round(props.minutes / 2))} chapters · ≈ {shotsTotal} shots of {props.seconds}s. Each shot is one paid video clip.</p>
          <button type="button" disabled={!!props.busy || props.idea.trim().length < 10} onClick={props.onOutline} className="studio-btn w-full rounded-[2px] px-3 py-1.5 text-[11px] font-semibold disabled:opacity-40">
            {outline ? "Rewrite outline" : "Write film outline"}
          </button>
        </div>
      </div>

      {props.busy ? <p className="flex items-center gap-2 text-xs text-studio-cyan"><Loader2 className="size-3 animate-spin" /> {props.busy}</p> : null}

      {outline ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={lbl}>Outline · {outline.chapters.length} chapters · {outline.approved ? "approved" : "draft"}</p>
            {!outline.approved ? (
              <button type="button" onClick={() => props.setOutline({ ...outline, approved: true })} className="studio-btn rounded-[2px] px-3 py-1 text-[11px] font-semibold">Approve outline</button>
            ) : null}
          </div>
          {outline.chapters.map((c, i) => {
            const s = props.stats(i);
            const prevWritten = i === 0 || outline.chapters[i - 1]?.written;
            return (
              <div key={i} className={box}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {editing === i ? (
                      <div className="space-y-1">
                        <input value={c.title} onChange={(e) => patch(i, { title: e.target.value })} className={inp} />
                        <textarea rows={3} value={c.summary} onChange={(e) => patch(i, { summary: e.target.value })} className={inp} />
                        <textarea rows={2} value={c.continuity} onChange={(e) => patch(i, { continuity: e.target.value })} className={inp} />
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-semibold">Chapter {i + 1}: {c.title}</p>
                        <p className="mt-0.5 text-[11px] text-studio-muted">{c.summary}</p>
                        <p className="mt-0.5 text-[10px] text-studio-muted"><span className="text-studio-cyan">Ends with:</span> {c.continuity}</p>
                      </>
                    )}
                  </div>
                  <button type="button" onClick={() => setEditing(editing === i ? null : i)} className="font-mono text-[10px] text-studio-cyan">{editing === i ? "Done" : "Edit"}</button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] text-studio-muted">{s.shots} shots · {s.framesApproved} frames approved · {s.rendered} rendered{s.failed ? ` · ${s.failed} failed` : ""}</span>
                  <span className="ml-auto" />
                  <button type="button" disabled={!outline.approved || !!props.busy || !prevWritten} onClick={() => props.onWriteChapter(i)} className="rounded-[2px] border border-studio-line px-2 py-1 text-[10px] hover:border-studio-cyan disabled:opacity-40" title={prevWritten ? "" : "Write the previous chapter first"}>
                    {c.written ? "Rewrite script" : "Write script"}
                  </button>
                  <button type="button" disabled={!c.written || !!props.busy} onClick={() => props.onFrames(i)} className="rounded-[2px] border border-studio-line px-2 py-1 text-[10px] hover:border-studio-cyan disabled:opacity-40">Generate frames</button>
                  <button type="button" disabled={!s.shots} onClick={() => props.onApproveFrames(i)} className="rounded-[2px] border border-studio-line px-2 py-1 text-[10px] hover:border-studio-cyan disabled:opacity-40">Approve frames</button>
                  <button type="button" disabled={!s.framesApproved} onClick={() => props.onRender(i)} className="studio-btn rounded-[2px] px-2 py-1 text-[10px] font-semibold disabled:opacity-40">Render chapter ({s.framesApproved - s.rendered})</button>
                  <button type="button" disabled={!s.shots} onClick={() => props.onOpen(i)} className="font-mono text-[10px] text-studio-cyan disabled:opacity-40">Open in storyboard</button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className={cn(box, "text-xs text-studio-muted")}>Write an outline first. You approve it, then each chapter is written, framed and rendered one at a time, continuing exactly where the last one ended.</p>
      )}
    </div>
  );
}
