import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveBrandProfile } from "@/lib/social.functions";
import {
  brandGaps,
  brandVoices,
  emojiUsage,
  emptyBrand,
  socialPlatforms,
  type BrandProfile,
} from "@/lib/social";
import { cn } from "@/lib/utils";

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="text-[10px] text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** The brand kit every AI-written post is generated from. */
export function BrandKit({
  brand,
  onSaved,
}: {
  brand: BrandProfile | null;
  onSaved: () => void;
}) {
  const save = useServerFn(saveBrandProfile);
  const [form, setForm] = useState({ ...emptyBrand, ...(brand ?? {}) });
  const [busy, setBusy] = useState(false);
  const gaps = brandGaps(form);

  const set = (k: string, v: string) => setForm({ ...form, [k]: v });
  const setHandle = (p: string, v: string) =>
    setForm({ ...form, handles: { ...(form.handles ?? {}), [p]: v } });

  const submit = async () => {
    setBusy(true);
    try {
      const res = (await save({
        data: {
          brand_name: form.brand_name,
          tagline: form.tagline,
          description: form.description,
          industry: form.industry,
          audience: form.audience,
          voice: form.voice,
          tone: form.tone,
          value_props: form.value_props,
          keywords: form.keywords,
          hashtags: form.hashtags,
          banned_words: form.banned_words,
          default_cta: form.default_cta,
          website: form.website,
          handles: form.handles ?? {},
          emoji_use: form.emoji_use,
          language: form.language,
        },
      })) as { ok: boolean; error: string | null };
      if (!res.ok) toast.error(res.error ?? "Could not save the brand kit");
      else {
        toast.success("Brand kit saved");
        onSaved();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel mt-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Brand kit</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            The AI agent writes every post from this. The richer it is, the less it sounds like a robot.
          </p>
        </div>
        <span
          className={cn(
            "tabular border px-2 py-1 text-[10px] uppercase tracking-[0.14em]",
            gaps.length === 0
              ? "border-emerald-500/50 text-emerald-600"
              : "border-amber-500/50 text-amber-600",
          )}
        >
          {gaps.length === 0 ? "Ready" : `${gaps.length} missing`}
        </span>
      </div>

      {gaps.length > 0 && (
        <p className="mt-3 border border-amber-500/40 px-3 py-2 text-[11px] text-amber-600">
          Still needed before the agent can write: {gaps.join(", ")}.
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <Field label="Brand name">
          <Input value={form.brand_name} onChange={(e) => set("brand_name", e.target.value)} />
        </Field>
        <Field label="Tagline">
          <Input value={form.tagline} onChange={(e) => set("tagline", e.target.value)} />
        </Field>
        <Field label="Industry">
          <Input
            placeholder="Real estate, salon, logistics…"
            value={form.industry}
            onChange={(e) => set("industry", e.target.value)}
          />
        </Field>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <Field label="What the business does" hint="2–3 sentences. Products, services, where you operate.">
          <Textarea
            rows={3}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </Field>
        <Field label="Who you sell to" hint="Be specific about the customer, not 'everyone'.">
          <Textarea rows={3} value={form.audience} onChange={(e) => set("audience", e.target.value)} />
        </Field>
        <Field label="Why customers choose you" hint="Differentiators, guarantees, results.">
          <Textarea
            rows={3}
            value={form.value_props}
            onChange={(e) => set("value_props", e.target.value)}
          />
        </Field>
        <Field label="Never say" hint="Words, claims or competitors the agent must avoid.">
          <Textarea
            rows={3}
            value={form.banned_words}
            onChange={(e) => set("banned_words", e.target.value)}
          />
        </Field>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4">
        <Field label="Voice">
          <select
            value={form.voice}
            onChange={(e) => set("voice", e.target.value)}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {brandVoices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Emoji use">
          <select
            value={form.emoji_use}
            onChange={(e) => set("emoji_use", e.target.value)}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {emojiUsage.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Language">
          <Input value={form.language} onChange={(e) => set("language", e.target.value)} />
        </Field>
        <Field label="Website">
          <Input value={form.website} onChange={(e) => set("website", e.target.value)} />
        </Field>
        <Field label="Default call to action">
          <Input
            placeholder="WhatsApp us on 024…"
            value={form.default_cta}
            onChange={(e) => set("default_cta", e.target.value)}
          />
        </Field>
        <Field label="Signature hashtags">
          <Input value={form.hashtags} onChange={(e) => set("hashtags", e.target.value)} />
        </Field>
        <Field label="Themes / keywords" hint="Comma separated.">
          <Input value={form.keywords} onChange={(e) => set("keywords", e.target.value)} />
        </Field>
        <Field label="Tone">
          <Input value={form.tone} onChange={(e) => set("tone", e.target.value)} />
        </Field>
      </div>

      <p className="mt-4 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Handles</p>
      <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-3">
        {socialPlatforms.map((p) => (
          <Field key={p.id} label={p.label}>
            <Input
              placeholder="@yourbrand"
              value={(form.handles ?? {})[p.id] ?? ""}
              onChange={(e) => setHandle(p.id, e.target.value)}
            />
          </Field>
        ))}
      </div>

      <div className="mt-4">
        <Button onClick={() => void submit()} disabled={busy}>
          {busy ? "Saving…" : "Save brand kit"}
        </Button>
      </div>
    </section>
  );
}
