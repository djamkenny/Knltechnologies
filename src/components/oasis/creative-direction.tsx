import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ImageField } from "@/components/market/image-field";
import { getCreativeDirection, saveCreativeDirection } from "@/lib/creative.functions";
import {
  creativeEngines,
  defaultCreativeDirection,
  imageDirection,
  layoutOptions,
  videoDirection,
  type CreativeDirection,
} from "@/lib/creative";

const label = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground";

function F({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className={label}>{title}</span>
      {children}
    </label>
  );
}

/** Admin control over the look and SEO of every generated post, image and video. */
export function CreativeDirectionPanel() {
  const load = useServerFn(getCreativeDirection);
  const save = useServerFn(saveCreativeDirection);
  const { data } = useQuery({ queryKey: ["creative-direction"], queryFn: () => load() });
  const [d, setD] = useState<CreativeDirection>(defaultCreativeDirection);
  const [preview, setPreview] = useState<"image" | "video">("image");

  useEffect(() => {
    if (data) setD(data);
  }, [data]);

  const set = <K extends keyof CreativeDirection>(k: K, v: CreativeDirection[K]) => setD((p) => ({ ...p, [k]: v }));
  const text = (k: keyof CreativeDirection) => ({
    value: d[k] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value as never),
  });
  const sub = <G extends "colors" | "prompt" | "seo">(g: G, k: keyof CreativeDirection[G]) => ({
    value: d[g][k] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setD((p) => ({ ...p, [g]: { ...p[g], [k]: e.target.value } })),
  });

  const has = { start: !!d.refs.start, middle: !!d.refs.middle, end: !!d.refs.end };
  const finalPrompt = useMemo(
    () => (preview === "image" ? imageDirection(d, has) : videoDirection(d, has)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d, preview],
  );

  const saving = useMutation({
    mutationFn: async () => {
      const res = await save({ data: d });
      if (!res.ok) throw new Error(res.error ?? "Could not save");
    },
    onSuccess: () => toast.success("Creative direction saved — every engine now uses it"),
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <section className="panel space-y-4 p-4">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">Creative direction</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Controls how every generated post, image and video looks, and the keywords the text is optimised for.
        </p>
      </div>

      <div>
        <span className={label}>Use it for</span>
        <div className="mt-1 flex flex-wrap gap-3">
          {creativeEngines.map((e) => (
            <label key={e.id} className="flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={d.engines[e.id]}
                onChange={(ev) => set("engines", { ...d.engines, [e.id]: ev.target.checked })}
              />
              {e.label}
            </label>
          ))}
        </div>
      </div>

      <h3 className={label}>SEO for the text</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <F title="Main keyword"><Input {...sub("seo", "primary_keyword")} placeholder="cheap groceries Accra" /></F>
        <F title="Related keywords (comma separated)"><Input {...sub("seo", "secondary_keywords")} placeholder="online shopping Ghana, home delivery" /></F>
        <F title="Location words"><Input {...sub("seo", "location")} placeholder="Accra, Ghana" /></F>
        <F title="Brand tags always included"><Input {...sub("seo", "brand_tags")} placeholder="#KnLMall #ShopGhana" /></F>
      </div>

      <h3 className={label}>Brand look</h3>
      <div className="grid gap-3 md:grid-cols-4">
        {(["primary", "accent", "background"] as const).map((c) => (
          <F key={c} title={`${c} colour`}>
            <div className="flex gap-2">
              <input type="color" value={d.colors[c] || "#000000"} onChange={sub("colors", c).onChange} className="h-9 w-10 border border-border" />
              <Input {...sub("colors", c)} />
            </div>
          </F>
        ))}
        <F title="Wordmark text"><Input {...text("wordmark")} /></F>
        <F title="Layout">
          <select value={d.layout} onChange={(e) => set("layout", e.target.value)} className="h-9 w-full border border-border bg-background px-2 text-xs">
            {layoutOptions.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </F>
        <F title="Font feel"><Input {...text("font")} /></F>
        <F title="Visual style"><Input {...text("visual_style")} placeholder="bright retail photography" /></F>
        <F title="Mood"><Input {...text("mood")} placeholder="warm, trustworthy" /></F>
        <F title="Lighting"><Input {...text("lighting")} placeholder="soft daylight" /></F>
        <F title="Composition"><Input {...text("composition")} placeholder="product centred, lots of space" /></F>
        <F title="Button text"><Input {...text("cta")} placeholder="Shop now" /></F>
        <F title="Price badge style"><Input {...text("price_badge")} placeholder="yellow circle, black text" /></F>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <F title="Always include"><Textarea rows={2} {...text("must_include")} /></F>
        <F title="Never include"><Textarea rows={2} {...text("never_include")} placeholder="people, other brand logos" /></F>
        <F title="Text on image rules"><Textarea rows={2} {...text("text_rules")} placeholder="max 6 words headline" /></F>
      </div>

      <h3 className={label}>Reference images</h3>
      <div className="grid gap-3 md:grid-cols-3">
        {(["start", "middle", "end"] as const).map((k) => (
          <ImageField
            key={k}
            label={`${k === "start" ? "Start" : k === "middle" ? "Middle" : "End"} image`}
            value={d.refs[k]}
            onChange={(v) => set("refs", { ...d.refs, [k]: v })}
          />
        ))}
      </div>

      <h3 className={label}>Prompt builder</h3>
      <div className="grid gap-3 md:grid-cols-3">
        <F title="Subject"><Input {...sub("prompt", "subject")} placeholder="the product" /></F>
        <F title="Scene"><Input {...sub("prompt", "scene")} placeholder="clean kitchen counter" /></F>
        <F title="Action (video)"><Input {...sub("prompt", "action")} placeholder="steam rises from the cup" /></F>
        <F title="Camera move (video)"><Input {...sub("prompt", "camera")} placeholder="slow push-in" /></F>
        <F title="Ending (video)"><Input {...sub("prompt", "ending")} placeholder="ends on a still hero shot" /></F>
        <F title="Sound (video)"><Input {...sub("prompt", "audio")} placeholder="soft upbeat music, no voice" /></F>
      </div>
      <F title="Extra direction"><Textarea rows={3} {...sub("prompt", "extra")} /></F>

      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className={label}>What the AI will be told</span>
          {(["image", "video"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPreview(p)}
              className={`border px-2 py-0.5 text-[10px] uppercase ${preview === p ? "border-foreground" : "border-border text-muted-foreground"}`}
            >
              {p}
            </button>
          ))}
        </div>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap border border-border bg-muted/40 p-2 font-mono text-[11px]">
          {finalPrompt}
        </pre>
      </div>

      <Button size="sm" onClick={() => saving.mutate()} disabled={saving.isPending}>
        {saving.isPending ? "Saving…" : "Save creative direction"}
      </Button>
    </section>
  );
}
