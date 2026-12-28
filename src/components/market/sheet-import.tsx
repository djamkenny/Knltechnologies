import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sheet, Loader2 } from "lucide-react";
import {
  previewSheetLink,
  type SheetImportResult,
  type SheetPreview,
} from "@/lib/store-sheet.functions";
import type { SheetProduct } from "@/lib/sheet-import.server";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Saved sheet link to prefill, if any. */
  initialUrl?: string;
  /** Server function that performs the import for this surface. */
  importFn: (args: { data: { url: string; save_link: boolean } }) => Promise<SheetImportResult>;
  onImported: () => void;
  heading: string;
  description: string;
}

/** Shared "fetch products from a Google Sheet" dialog (store + Home & Style admin). */
export function SheetImportDialog({ open, onOpenChange, initialUrl = "", importFn, onImported, heading, description }: Props) {
  const preview = useServerFn(previewSheetLink);
  const [url, setUrl] = useState(initialUrl);
  const [rows, setRows] = useState<SheetProduct[] | null>(null);
  const [busy, setBusy] = useState<"preview" | "import" | null>(null);

  async function onPreview() {
    setBusy("preview");
    const res: SheetPreview = await preview({ data: { url, save_link: false } }).catch(() => ({
      ok: false,
      error: "Could not reach the server. Try again.",
    }));
    setBusy(null);
    if (!res.ok || !res.products) {
      toast.error(res.error ?? "Could not read that sheet");
      setRows(null);
      return;
    }
    setRows(res.products);
  }

  async function onImport() {
    setBusy("import");
    const res = await importFn({ data: { url, save_link: true } }).catch(
      (): SheetImportResult => ({ ok: false, error: "Could not reach the server. Try again." }),
    );
    setBusy(null);
    if (!res.ok) {
      toast.error(res.error ?? "Import failed");
      return;
    }
    toast.success(
      `Imported ${res.total ?? 0} products — ${res.added ?? 0} new, ${res.updated ?? 0} updated`,
    );
    setRows(null);
    onOpenChange(false);
    onImported();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogTitle className="flex items-center gap-2"><Sheet className="size-4" />{heading}</DialogTitle>
        <p className="text-xs text-muted-foreground">{description}</p>
        <p className="text-[11px] text-muted-foreground">
          Share the sheet as <strong>“Anyone with the link can view”</strong>. Columns: <span className="font-mono">Name, Price, Description, Category, Image, Stock</span> (only Name is required; add a <span className="font-mono">Currency</span> column with USD for dollar prices).
        </p>
        <div className="flex gap-2">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste the Google Sheet link…"
            aria-label="Google Sheet link"
          />
          <Button variant="outline" disabled={busy !== null || url.trim().length < 5} onClick={() => void onPreview()}>
            {busy === "preview" ? <Loader2 className="size-4 animate-spin" /> : "Fetch sheet"}
          </Button>
        </div>
        {rows && (
          <>
            <div className="max-h-64 overflow-auto border border-border">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted">
                  <tr className="text-left">
                    <th className="p-2">Name</th><th className="p-2">Price</th><th className="p-2">Category</th><th className="p-2">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.slice(0, 50).map((r, i) => (
                    <tr key={i}>
                      <td className="p-2">{r.name}</td>
                      <td className="p-2 tabular-nums">{r.price > 0 ? `${r.currency} ${r.price.toFixed(2)}` : "—"}</td>
                      <td className="p-2">{r.category ?? "—"}</td>
                      <td className="p-2 tabular-nums">{r.stock ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-muted-foreground">{rows.length} products found{rows.length > 50 ? ` (showing first 50)` : ""}. Matching names update existing entries; new names are added.</p>
              <Button disabled={busy !== null} onClick={() => void onImport()}>
                {busy === "import" ? <Loader2 className="size-4 animate-spin" /> : `Import ${rows.length} products`}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
