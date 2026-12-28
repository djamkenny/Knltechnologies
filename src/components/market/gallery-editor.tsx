import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeUrl } from "@/lib/market-normalize";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 8;
const MAX_BYTES = 10 * 1024 * 1024;

/** Public read URL for an uploaded object (private bucket, served by our API). */
export function storeImageUrl(path: string) {
  return `/api/public/store-image/${path.split("/").map(encodeURIComponent).join("/")}`;
}

interface Props {
  images: string[];
  onChange: (next: string[]) => void;
  error?: string | null;
}

/** Multi-photo gallery editor: upload files, paste links, reorder, remove. */
export function GalleryEditor({ images, onChange, error }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [link, setLink] = useState("");
  const [uploading, setUploading] = useState(false);

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const room = MAX_PHOTOS - images.length;
    if (room <= 0) {
      toast.error(`Up to ${MAX_PHOTOS} photos per listing`);
      return;
    }
    setUploading(true);
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) {
      setUploading(false);
      toast.error("Sign in again to upload photos");
      return;
    }
    const added: string[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      if (!file.type.startsWith("image/")) {
        toast.error(`${file.name} is not an image`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name} is larger than 10MB`);
        continue;
      }
      const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${userId}/${crypto.randomUUID()}.${ext || "jpg"}`;
      const { error: upErr } = await supabase.storage
        .from("store-media")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) {
        toast.error(`Upload failed: ${upErr.message}`);
        continue;
      }
      added.push(storeImageUrl(path));
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    if (added.length) {
      onChange([...images, ...added]);
      toast.success(`${added.length} photo${added.length > 1 ? "s" : ""} added`);
    }
  }

  function addLink() {
    const url = normalizeUrl(link);
    if (!url) return;
    if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(url)) {
      toast.error("Paste a web address like example.com/photo.jpg");
      return;
    }
    if (images.length >= MAX_PHOTOS) {
      toast.error(`Up to ${MAX_PHOTOS} photos per listing`);
      return;
    }
    onChange([...images, url]);
    setLink("");
  }

  function move(index: number, delta: number) {
    const next = [...images];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    onChange(next);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void uploadFiles(e.target.files)}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading || images.length >= MAX_PHOTOS}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? "Uploading…" : "Upload photos"}
        </Button>
        <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          {images.length}/{MAX_PHOTOS} · first photo is the cover
        </span>
      </div>

      <div className="flex gap-2">
        <Input
          value={link}
          placeholder="…or paste an image link"
          onChange={(e) => setLink(e.target.value)}
          onBlur={() => setLink((v) => (v.trim() ? normalizeUrl(v) : ""))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addLink();
            }
          }}
        />
        <Button type="button" variant="outline" size="sm" onClick={addLink}>
          Add
        </Button>
      </div>

      {error ? (
        <p className="text-[11px] text-destructive">
          <span className="font-mono">images</span>: {error}
        </p>
      ) : null}

      {images.length ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((src, i) => (
            <figure
              key={`${src}-${i}`}
              className={cn(
                "group relative overflow-hidden border border-border bg-muted/30",
                i === 0 && "ring-1 ring-primary",
              )}
            >
              <img src={src} alt={`Listing photo ${i + 1}`} className="h-20 w-full object-cover" />
              {i === 0 ? (
                <figcaption className="absolute left-0 top-0 bg-primary px-1 text-[9px] uppercase tracking-[0.12em] text-primary-foreground">
                  Cover
                </figcaption>
              ) : null}
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-background/85 px-1 py-0.5 text-[10px]">
                <button type="button" className="px-1" onClick={() => move(i, -1)} aria-label="Move photo left">
                  ←
                </button>
                <button
                  type="button"
                  className="px-1 text-destructive"
                  onClick={() => onChange(images.filter((_, idx) => idx !== i))}
                  aria-label="Remove photo"
                >
                  ✕
                </button>
                <button type="button" className="px-1" onClick={() => move(i, 1)} aria-label="Move photo right">
                  →
                </button>
              </div>
            </figure>
          ))}
        </div>
      ) : null}
    </div>
  );
}
