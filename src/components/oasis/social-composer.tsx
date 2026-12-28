import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { generateSocialPost } from "@/lib/social.functions";
import {
  brandReady,
  briefGaps,
  briefRequirements,
  briefScore,
  emojiUsage,
  emptyBrief,
  postFormats,
  postObjectives,
  socialPlatforms,
  type BrandProfile,
  type PostBrief,
} from "@/lib/social";
import { cn } from "@/lib/utils";

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
      </span>
      {children}
      {hint && <span className="text-[10px] text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** Brief-first composer: the agent only runs on a complete brief. */
export function SocialComposer({
  brand,
  remaining,
  onGenerated,
  onNeedCredits,
  onEditBrand,
}: {
  brand: BrandProfile | null;
  remaining: number;
  onGenerated: () => void;
  onNeedCredits: () => void;
  onEditBrand: () => void;
}) {
  const generate = useServerFn(generateSocialPost);
  const [brief, setBrief] = useState<PostBrief>(emptyBrief);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const platform = socialPlatforms.find((p) => p.id === brief.platform)!;
  const gaps = briefGaps(brief);
  const score = briefScore(brief);
  const kitReady = brandReady(brand ?? {});
  const set = (k: keyof PostBrief, v: string) => setBrief({ ...brief, [k]: v });

  const run = async () => {
    if (!kitReady) {
      toast.error("Finish your brand kit first");
      onEditBrand();
      return;
    }
    if (gaps.length) {
      toast.error(`Brief incomplete: ${gaps.map((g) => g.label).join(", ")}`);
      return;
    }
    if (remaining <= 0) {
      onNeedCredits();
      return;
    }
    setBusy(true);
    setPreview(null);
    try {
      const res = (await generate({ data: brief })) as {
        ok: boolean;
        error: string | null;
        body?: string;
        needCredits?: boolean;
      };
      if (!res.ok) {
        toast.error(res.error ?? "Could not generate the post");
        if (res.needCredits) onNeedCredits();
        return;
      }
      setPreview(res.body ?? "");
      toast.success("Post written — review it under Posts");
      onGenerated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel mt-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Write a social post</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {platform.hint} · target ≈ {platform.maxChars} characters
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-40">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <span>Brief strength</span>
              <span className="tabular">{score}%</span>
            </div>
            <div className="mt-1 h-1 w-full bg-border">
              <div
                className={cn(
                  "h-1",
                  score >= 85 ? "bg-emerald-500" : score >= 50 ? "bg-amber-500" : "bg-destructive",
                )}
                style={{ width: `${score}%` }}
              />
            </div>
          </div>
          <span className="tabular border border-border px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {remaining} left
          </span>
        </div>
      </div>

      {!kitReady && (
        <p className="mt-3 border border-amber-500/40 px-3 py-2 text-[11px] text-amber-600">
          Your brand kit is incomplete — the agent needs it to sound like you.{" "}
          <button onClick={onEditBrand} className="underline underline-offset-2">
            Complete brand kit
          </button>
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
        <Field label="Platform" required>
          <select
            value={brief.platform}
            onChange={(e) => set("platform", e.target.value)}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {socialPlatforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Post format" required>
          <select
            value={brief.post_format}
            onChange={(e) => set("post_format", e.target.value)}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {postFormats.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Objective" required>
          <select
            value={brief.objective}
            onChange={(e) => set("objective", e.target.value)}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            {postObjectives.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Publish date">
          <Input
            type="date"
            value={brief.scheduled_for}
            onChange={(e) => set("scheduled_for", e.target.value)}
          />
        </Field>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <Field
          label="Topic / angle"
          required
          hint={briefRequirements[0]!.help}
        >
          <Input value={brief.topic} onChange={(e) => set("topic", e.target.value)} />
        </Field>
        <Field label="Who this post is for" required hint={briefRequirements[2]!.help}>
          <Input value={brief.audience} onChange={(e) => set("audience", e.target.value)} />
        </Field>
        <Field label="Key message" required hint={briefRequirements[1]!.help}>
          <Textarea
            rows={3}
            value={brief.key_message}
            onChange={(e) => set("key_message", e.target.value)}
          />
        </Field>
        <Field label="Proof / specifics" required hint={briefRequirements[3]!.help}>
          <Textarea rows={3} value={brief.proof} onChange={(e) => set("proof", e.target.value)} />
        </Field>
        <Field label="Call to action" required hint={briefRequirements[4]!.help}>
          <Input value={brief.cta} onChange={(e) => set("cta", e.target.value)} />
        </Field>
        <Field label="Link to include">
          <Input value={brief.link} onChange={(e) => set("link", e.target.value)} />
        </Field>
        <Field label="Hashtags" hint={`Default for ${platform.label}: ${platform.hashtags}`}>
          <Input value={brief.hashtags} onChange={(e) => set("hashtags", e.target.value)} />
        </Field>
        <Field label="Emoji use">
          <select
            value={brief.emoji_use}
            onChange={(e) => set("emoji_use", e.target.value)}
            className="border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="">Use brand default</option>
            {emojiUsage.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Avoid in this post">
          <Input value={brief.avoid} onChange={(e) => set("avoid", e.target.value)} />
        </Field>
        <Field label="Extra notes for the agent">
          <Input value={brief.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </div>

      {gaps.length > 0 && (
        <ul className="mt-4 space-y-1 border border-border p-3">
          {gaps.map((g) => (
            <li key={g.label} className="text-[11px] text-muted-foreground">
              <span className="text-destructive">•</span> <strong>{g.label}</strong> — {g.help}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button onClick={() => void run()} disabled={busy || gaps.length > 0 || !kitReady}>
          {busy ? "Agent is writing…" : "Generate post (1 credit)"}
        </Button>
        <Button variant="outline" onClick={() => setBrief(emptyBrief)} disabled={busy}>
          Clear brief
        </Button>
        <p className="text-[11px] text-muted-foreground">
          Every generation costs one credit — free posts are used first.
        </p>
      </div>

      {preview && (
        <div className="mt-4 border border-border p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Latest draft
          </p>
          <p className="mt-2 whitespace-pre-wrap text-[13px]">{preview}</p>
        </div>
      )}
    </section>
  );
}
