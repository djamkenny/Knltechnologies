import { useEffect, useRef, useState } from "react";
import { Loader2, Music, X, Youtube } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { importYouTubeAudio, type ImportedStudioAudio } from "@/lib/studio-audio.functions";
import { youtubeVideoId } from "@/lib/youtube-audio";

export function YouTubeAudioImport({ onImported }: { onImported: (audio: ImportedStudioAudio) => void }) {
  const importAudio = useServerFn(importYouTubeAudio);
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!youtubeVideoId(url)) { toast.error("Paste a valid YouTube video or Shorts link."); return; }
    if (!rights) { toast.error("Confirm that you have permission to use this song."); return; }
    setBusy(true);
    try {
      const result = await importAudio({ data: { url, rightsConfirmed: true } });
      if (!result.ok) { toast.error(result.error); return; }
      onImported(result.audio);
      toast.success("Song added to the Music track and saved with this project.");
      setOpen(false);
      setUrl("");
      setRights(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The song could not be imported.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1 rounded-[2px] border border-studio-line px-2 py-1 text-[11px] hover:border-studio-cyan">
        <Youtube className="size-3" /> Import YouTube song
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-studio-bg/85 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="youtube-audio-title" className="w-full max-w-md rounded-[2px] border border-studio-line bg-studio-panel p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-studio-cyan">Studio audio</p>
                <h2 id="youtube-audio-title" className="mt-1 flex items-center gap-2 text-base font-semibold"><Youtube className="size-4" /> Import a song from YouTube</h2>
              </div>
              <button type="button" aria-label="Close YouTube importer" disabled={busy} onClick={() => setOpen(false)} className="p-1 text-studio-muted hover:text-studio-fg disabled:opacity-40"><X className="size-4" /></button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-studio-muted">We extract only the audio, save it to your project and place it on the Music track. Videos up to 15 minutes and 25MB are supported.</p>
            <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3">
              <label className="block">
                <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted">YouTube link</span>
                <input ref={inputRef} type="url" required maxLength={500} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://www.youtube.com/watch?v=…" className="w-full rounded-[2px] border border-studio-line bg-studio-card px-3 py-2 text-xs outline-none focus:border-studio-cyan" />
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-studio-muted">
                <input type="checkbox" checked={rights} onChange={(event) => setRights(event.target.checked)} className="mt-0.5" />
                <span>I own this song or have permission to use it in my video.</span>
              </label>
              <button type="submit" disabled={busy || !url.trim() || !rights} className="studio-btn flex w-full items-center justify-center gap-2 rounded-[2px] px-3 py-2 text-xs font-semibold disabled:opacity-40">
                {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Music className="size-3.5" />}
                {busy ? "Extracting and saving audio…" : "Extract audio & add to Music"}
              </button>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
