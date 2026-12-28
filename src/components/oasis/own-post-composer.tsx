import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { uploadOwnMedia } from "@/lib/store-upload";
import { postOwnContent } from "@/lib/own-post.functions";

/** Upload your own photo or video, write a caption and post it to your own pages. */
export function OwnPostComposer({
  scope,
  channels,
  onPosted,
}: {
  scope: "admin" | "business";
  channels: { id: string; label: string }[];
  onPosted?: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const postFn = useServerFn(postOwnContent);
  const [media, setMedia] = useState<{ url: string; kind: "image" | "video" } | null>(null);
  const [caption, setCaption] = useState("");
  const [link, setLink] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setUploading(true);
    const r = await uploadOwnMedia(f);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    if (r.error || !r.url) { toast.error(r.error ?? "Upload failed"); return; }
    setMedia({ url: r.url, kind: r.kind });
  }

  async function post() {
    if (!caption.trim()) { toast.error("Write a caption first"); return; }
    if (!channels.length) { toast.error("Connect a social page first"); return; }
    setPosting(true);
    try {
      const r = await postFn({ data: { scope, caption, link, media_url: media?.url ?? "", media_kind: media?.kind ?? "none", channel_ids: picked } });
      if (r.sent) {
        toast.success(`Posted to ${r.sent} page(s)`);
        setCaption(""); setLink(""); setMedia(null); setPicked([]);
        onPosted?.();
      } else toast.error(r.error ?? r.results.find((x) => !x.ok)?.detail ?? "Nothing was posted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not post");
    } finally { setPosting(false); }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? "Uploading…" : media ? "Change photo / video" : "Upload photo or video"}
        </Button>
        {media && <Button type="button" variant="ghost" size="sm" onClick={() => setMedia(null)}>Remove</Button>}
        <span className="text-[11px] text-muted-foreground">Up to 50MB. Instagram needs a photo or video.</span>
      </div>
      {media && (media.kind === "image"
        ? <img src={media.url} alt="Your upload" className="max-h-56 rounded-md border object-contain" />
        : <video src={media.url} controls className="max-h-56 rounded-md border" />)}
      <Textarea rows={4} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Write your caption…" />
      <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link (optional)" />
      <div className="flex flex-wrap gap-2">
        {channels.length === 0 && <span className="text-xs text-muted-foreground">No pages connected yet.</span>}
        {channels.map((c) => {
          const on = picked.includes(c.id);
          return (
            <button key={c.id} type="button" onClick={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])}
              className={`rounded-md border px-2 py-1 text-xs ${on ? "border-primary bg-primary/10" : "border-border"}`}>
              {c.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" disabled={posting || uploading} onClick={() => void post()}>
          {posting ? "Posting…" : picked.length ? `Post to ${picked.length} page(s)` : "Post to all my pages"}
        </Button>
        {scope === "business" && <span className="text-[11px] text-muted-foreground">Uses 1 credit; refunded if nothing posts.</span>}
      </div>
    </div>
  );
}
