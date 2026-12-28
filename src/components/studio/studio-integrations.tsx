import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  deleteStudioKey, getStudioPreferences, listStudioKeys, saveStudioKey, saveStudioPreferences, testStudioKey,
} from "@/lib/studio-access.functions";
import { studioCosts, studioJobLabel, studioProviders, type StudioJob, type StudioProvider } from "@/lib/studio-credits";

const box = "rounded-[2px] border border-studio-line bg-studio-panel p-3";
const lbl = "mb-1 block font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted";
const inp = "w-full rounded-[2px] border border-studio-line bg-studio-card px-2 py-1.5 text-xs outline-none focus:border-studio-cyan";
const jobs: { id: StudioJob; title: string }[] = [
  { id: "text", title: "Writing" },
  { id: "image", title: "Images" },
  { id: "video", title: "Video" },
];

function JobChoices({ saved }: { saved: Set<string> }) {
  const qc = useQueryClient();
  const get = useServerFn(getStudioPreferences);
  const save = useServerFn(saveStudioPreferences);
  const { data } = useQuery({ queryKey: ["studio-prefs"], queryFn: () => get() });
  const [prefs, setPrefs] = useState<Record<StudioJob, string>>({ text: "auto", image: "auto", video: "auto" });
  useEffect(() => { if (data) setPrefs(data as Record<StudioJob, string>); }, [data]);
  async function change(job: StudioJob, v: string) {
    const next = { ...prefs, [job]: v };
    setPrefs(next);
    const r = await save({ data: next as never });
    if (!r.ok) toast.error(r.error ?? "Could not save"); else toast.success("Saved");
    void qc.invalidateQueries({ queryKey: ["studio-prefs"] });
  }
  return (
    <div className={box}>
      <p className="text-sm font-semibold">Which AI runs each step</p>
      <p className="text-[11px] text-studio-muted">Your own key costs no credits but needs the $10 monthly pass (see Account). KnL AI uses your Studio credits.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {jobs.map((j) => (
          <label key={j.id} className="block"><span className={lbl}>{j.title}</span>
            <select value={prefs[j.id]} onChange={(e) => void change(j.id, e.target.value)} className={inp}>
              <option value="auto">Automatic (my key, else KnL AI)</option>
              <option value="knl">KnL AI · {studioCosts[j.id]} credits</option>
              {studioProviders.filter((p) => p.jobs.includes(j.id)).map((p) => (
                <option key={p.id} value={p.id} disabled={!saved.has(p.id)}>{p.name}{saved.has(p.id) ? "" : " (add key first)"}</option>
              ))}
            </select>
            <span className="mt-0.5 block text-[10px] text-studio-muted">{studioJobLabel[j.id]}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function StudioIntegrations() {
  const qc = useQueryClient();
  const list = useServerFn(listStudioKeys);
  const save = useServerFn(saveStudioKey);
  const test = useServerFn(testStudioKey);
  const del = useServerFn(deleteStudioKey);
  const { data } = useQuery({ queryKey: ["studio-keys"], queryFn: () => list() });
  const [values, setValues] = useState<Record<string, string>>({});
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const refresh = () => void qc.invalidateQueries({ queryKey: ["studio-keys"] });
  const keyFor = (p: StudioProvider, twoPart?: boolean) => (twoPart ? `${(values[p] ?? "").trim()}:${(secrets[p] ?? "").trim()}` : values[p] ?? "");

  const saveM = useMutation({
    mutationFn: (p: { id: StudioProvider; twoPart: boolean | undefined }) => save({ data: { provider: p.id, key: keyFor(p.id, p.twoPart) } }),
    onSuccess: (r, p) => {
      if (!r.ok) { toast.error(r.error ?? "Key rejected"); return; }
      toast.success(r.verified ? "Key verified and saved" : "Key saved — it will be checked on first use");
      setValues((v) => ({ ...v, [p.id]: "" })); setSecrets((v) => ({ ...v, [p.id]: "" })); refresh();
    },
  });
  const saved = new Set((data?.keys ?? []).map((k) => k.provider));

  return (
    <div className="max-w-3xl space-y-3 pt-0">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">Your AI services</p>
      {data?.usesKnlAI ? (
        <p className={`${box} text-[11px] text-studio-muted`}>Your admin account uses KnL's built-in AI for free. Other Studio users can add their own keys here or pay with credits.</p>
      ) : (
        <p className={`${box} text-[11px] text-studio-muted`}>Add your own accounts to use them at no credit cost. Keys are encrypted and never shown again — only the last 4 characters.</p>
      )}
      {!data?.usesKnlAI ? <JobChoices saved={saved} /> : null}
      {jobs.map((j) => (
        <div key={j.id} className="space-y-2">
          <p className={lbl}>{j.title}</p>
          <div className="grid gap-2 md:grid-cols-2">
            {studioProviders.filter((p) => p.jobs[0] === j.id).map((p) => {
              const k = data?.keys.find((x) => x.provider === p.id);
              const ready = p.twoPart ? !!values[p.id] && !!secrets[p.id] : !!values[p.id];
              return (
                <div key={p.id} className={box}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{p.name}</p>
                      <p className="text-[10px] text-studio-muted">Used for: {p.jobs.map((x) => jobs.find((y) => y.id === x)?.title).join(", ")}</p>
                    </div>
                    <span className="font-mono text-[10px] text-studio-muted">
                      {k ? `Saved ••••${k.last4}${k.verified_at ? " · verified" : ""}` : "Not connected"}
                    </span>
                  </div>
                  <label className="mt-2 block"><span className={lbl}>{p.twoPart ? "Access key" : "API key"} ({p.where})</span>
                    <input type="password" autoComplete="off" value={values[p.id] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [p.id]: e.target.value }))} className={inp} placeholder={k ? "Paste a new key to replace" : "Paste your key"} /></label>
                  {p.twoPart ? (
                    <label className="mt-2 block"><span className={lbl}>Secret key</span>
                      <input type="password" autoComplete="off" value={secrets[p.id] ?? ""} onChange={(e) => setSecrets((v) => ({ ...v, [p.id]: e.target.value }))} className={inp} /></label>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" disabled={!ready || saveM.isPending} onClick={() => saveM.mutate({ id: p.id, twoPart: p.twoPart })} className="studio-btn rounded-[2px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40">Save</button>
                    {k ? (
                      <>
                        <button type="button" onClick={async () => { const r = await test({ data: { provider: p.id } }); if (r.ok) toast.success(r.error ?? "Connection works"); else toast.error(r.error ?? "Test failed"); refresh(); }} className="rounded-[2px] border border-studio-line px-3 py-1 text-[11px] hover:border-studio-cyan">Test</button>
                        <button type="button" onClick={async () => { await del({ data: { provider: p.id } }); toast.success("Key removed"); refresh(); }} className="rounded-[2px] border border-studio-line px-3 py-1 text-[11px] text-studio-amber">Remove</button>
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
