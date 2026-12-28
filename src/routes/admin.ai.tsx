import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getAiSettings, removeAiKey, saveAiKey, saveAiSettings, testSavedAiKey, type AiSettingsView,
} from "@/lib/ai-settings.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/ai")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "AI & Business APIs — KnL Admin" },
      { name: "description", content: "Connect KnL's own OpenAI, Gemini or Anthropic keys to power content generation." },
      { property: "og:title", content: "AI & Business APIs — KnL Admin" },
      { property: "og:description", content: "Choose which AI account powers KnL content generation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AiAdmin,
});

const box = "rounded-md border border-border bg-card p-5";
const lbl = "mb-1 block text-[10px] uppercase tracking-[0.18em] text-muted-foreground";

const PROVIDERS = [
  { id: "openai", name: "OpenAI", hint: "platform.openai.com → API keys (sk-…). Text + images.", text: true, image: true },
  { id: "gemini", name: "Google Gemini", hint: "aistudio.google.com → Get API key (AIza…). Text + images.", text: true, image: true },
  { id: "anthropic", name: "Anthropic Claude", hint: "console.anthropic.com → API keys (sk-ant-…). Text only.", text: true, image: false },
] as const;

const MODES = [
  { id: "lovable", name: "Workspace AI", desc: "Uses workspace credits (current default)." },
  { id: "own", name: "My business keys only", desc: "Never uses workspace credits. Generation stops if a key is missing." },
  { id: "own_fallback", name: "My keys, fallback to workspace", desc: "Uses your keys first; workspace AI only if none is saved." },
] as const;

function KeyCard({ p, saved, onChange }: { p: (typeof PROVIDERS)[number]; saved: string | null; onChange: () => void }) {
  const save = useServerFn(saveAiKey);
  const test = useServerFn(testSavedAiKey);
  const remove = useServerFn(removeAiKey);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<{ ok: boolean; error?: string | null }>, okMsg: string) {
    setBusy(true);
    try {
      const r = await fn();
      if (r.ok) { toast.success(okMsg); setKey(""); onChange(); } else toast.error(r.error ?? "Failed");
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className={box}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="font-medium">{p.name}</div>
        <span className={cn("rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em]",
          saved ? "border-primary text-primary" : "border-border text-muted-foreground")}>
          {saved ? "Connected" : "Not set"}
        </span>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{p.hint}</p>
      <label className={lbl}>{saved ? "Replace key" : "API key"}</label>
      <Input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste key" autoComplete="off" />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy || key.trim().length < 10}
          onClick={() => run(() => save({ data: { provider: p.id, key: key.trim() } }), "Key verified and saved")}>Save & verify</Button>
        {saved && (
          <>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => test({ data: { provider: p.id } }), "Key works")}>Test</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => remove({ data: { provider: p.id } }), "Key removed")}>Remove</Button>
          </>
        )}
      </div>
      {saved && <p className="mt-2 font-mono text-[10px] text-muted-foreground">Updated {new Date(saved).toLocaleString()}</p>}
    </div>
  );
}

function AiAdmin() {
  const get = useServerFn(getAiSettings);
  const saveSettings = useServerFn(saveAiSettings);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-ai-settings"], queryFn: () => get() });
  const [form, setForm] = useState<Omit<AiSettingsView, "keys"> | null>(null);
  useEffect(() => { if (data && !form) { const { keys: _k, ...rest } = data; setForm(rest); } }, [data, form]);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin-ai-settings"] });

  if (isLoading || !data || !form) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;

  async function onSave() {
    try { await saveSettings({ data: form! }); toast.success("AI routing saved"); refresh(); }
    catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <div>
        <p className={lbl}>Settings</p>
        <h1 className="text-2xl font-semibold">AI & Business APIs</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose whose AI account pays for marketing images, social posts, Business OS captions, the business agent and email copy.
          Keys are encrypted and never shown again.
        </p>
      </div>

      <section className={box}>
        <p className={lbl}>Who pays for generation</p>
        <div className="grid gap-2 md:grid-cols-3">
          {MODES.map((m) => (
            <button key={m.id} type="button" onClick={() => setForm({ ...form, mode: m.id })}
              className={cn("rounded-md border p-3 text-left transition-colors",
                form.mode === m.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted")}>
              <div className="text-sm font-medium">{m.name}</div>
              <div className="mt-1 text-xs text-muted-foreground">{m.desc}</div>
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <label className={lbl}>Text writer</label>
            <select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              value={form.text_provider} onChange={(e) => setForm({ ...form, text_provider: e.target.value as AiSettingsView["text_provider"] })}>
              {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl}>Text model (optional)</label>
            <Input value={form.text_model} onChange={(e) => setForm({ ...form, text_model: e.target.value })}
              placeholder={form.text_provider === "openai" ? "gpt-4o-mini" : form.text_provider === "gemini" ? "gemini-2.5-flash" : "claude-sonnet-4-5"} />
          </div>
          <div>
            <label className={lbl}>Image generator</label>
            <select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              value={form.image_provider} onChange={(e) => setForm({ ...form, image_provider: e.target.value as AiSettingsView["image_provider"] })}>
              <option value="none">Workspace AI</option>
              <option value="openai">OpenAI (gpt-image-1)</option>
              <option value="gemini">Gemini (2.5 Flash Image)</option>
            </select>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Promo videos still use workspace AI. KnL Studio testers keep using their own keys from Studio → Account.
        </p>
        <Button className="mt-4" onClick={onSave}>Save routing</Button>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        {PROVIDERS.map((p) => <KeyCard key={p.id} p={p} saved={data.keys[p.id] ?? null} onChange={refresh} />)}
      </div>
    </div>
  );
}
