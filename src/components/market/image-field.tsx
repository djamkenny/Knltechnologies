import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadStoreImage } from "@/lib/store-upload";

interface Props {
  label: string;
  value: string;
  onChange: (next: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  error?: React.ReactNode;
  previewClassName?: string;
}

/** Single image field: upload a file or paste a link. */
export function ImageField({
  label,
  value,
  onChange,
  onBlur,
  invalid,
  error,
  previewClassName = "h-16 w-16 object-cover",
}: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    const res = await uploadStoreImage(file);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    if (res.error || !res.url) {
      toast.error(res.error ?? "Upload failed");
      return;
    }
    onChange(res.url);
    toast.success("Image uploaded");
  }

  return (
    <div className="space-y-1.5">
      <Label className="text-[11px]">{label}</Label>
      <div className="flex gap-2">
        <Input
          value={value}
          placeholder="example.com/image.jpg"
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={invalid}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void onFile(e.target.files)}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          {busy ? "Uploading…" : "Upload"}
        </Button>
      </div>
      {value ? (
        <img src={value} alt={label} className={`border border-border ${previewClassName}`} />
      ) : null}
      {error}
    </div>
  );
}
