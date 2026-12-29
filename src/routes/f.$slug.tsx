import { useRef, useState } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getPublicForm, submitPublicForm } from "@/lib/recruit.functions";
import { autoScreenApplication } from "@/lib/hr-matching.functions";
import { isPhotoUploadField, isPhotoUploadMimeType, label, photoUploadCount } from "@/lib/recruit";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/f/$slug")({
  loader: async ({ params }) => {
    if (!/^[a-z0-9]{6,20}$/.test(params.slug)) throw notFound();
    const f = await getPublicForm({ data: { slug: params.slug } });
    if (!f) throw notFound();
    return f;
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? [
      { title: `${loaderData.title}${loaderData.business ? ` — ${loaderData.business}` : ""}` },
      { name: "description", content: loaderData.description ?? `Fill in ${loaderData.title}` },
      { property: "og:title", content: loaderData.title },
      { property: "og:description", content: loaderData.description ?? `Fill in ${loaderData.title}` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ] : [{ title: "Form" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: () => <Shell><p className="text-sm">Something went wrong loading this form. Please refresh.</p></Shell>,
  notFoundComponent: () => <Shell><h1 className="font-shop-display text-2xl font-bold">Form not available</h1><p className="mt-2 text-sm text-shop-muted">This form is closed or the link is incorrect.</p></Shell>,
  component: PublicForm,
});

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="min-h-screen bg-shop-soft px-4 py-10"><div className="mx-auto max-w-xl rounded-xl border border-shop-line bg-shop-surface p-5 sm:p-8">{children}</div></main>;
}
const inp = "mt-1 h-11 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";

function PublicForm() {
  const f = Route.useLoaderData();
  const { slug } = Route.useParams();
  const submit = useServerFn(submitPublicForm);
  const screen = useServerFn(autoScreenApplication);
  const [a, setA] = useState<Record<string, string>>({});
  const [hp, setHp] = useState("");
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  if (done) return <Shell><h1 className="font-shop-display text-2xl font-bold">Thank you!</h1><p className="mt-2 text-sm text-shop-muted">Your response has been sent{f.business ? ` to ${f.business}` : ""}. {f.kind === "application" ? "We'll contact you if you're shortlisted." : "We'll be in touch soon."}</p></Shell>;
  return <Shell>
    {f.business && <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">{f.business}</p>}
    <h1 className="mt-1 font-shop-display text-2xl font-bold">{f.title}</h1>
    {f.description && <p className="mt-2 whitespace-pre-line text-sm text-shop-muted">{f.description}</p>}
    {f.job && <div className="mt-4 rounded-lg border border-shop-line bg-shop-soft p-3 text-sm"><p className="font-semibold">{f.job.title}</p><p className="text-xs text-shop-muted">{[f.job.location, label(f.job.job_type), f.job.salary].filter(Boolean).join(" · ")}</p>{f.job.description && <p className="mt-2 whitespace-pre-line text-xs">{f.job.description}</p>}</div>}
    <form className="mt-5 space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { const fd = new FormData(); fd.append("payload", JSON.stringify({ slug, answers: a, website: hp })); for (const [k, values] of Object.entries(files)) for (const value of values) fd.append(`file:${k}`, value); const r = await submit({ data: fd }); if (r.ok) { setDone(true); if ("screen" in r && r.screen) void screen({ data: { response: r.screen } }).catch(() => undefined); } else setErr(r.error); } catch { setErr("Could not send. Please try again."); } setBusy(false); }}>
      {f.fields.map((x) => {
        const photoUpload = isPhotoUploadField(x);
        const photoCount = photoUploadCount(x);
        const inputId = `form-field-${x.id}`;
        const selectedFiles = files[x.id] ?? [];
        return <div key={x.id} className="block text-sm font-semibold">
          <label htmlFor={inputId}>{x.label}{x.required && <span className="text-destructive"> *</span>}</label>
          {x.type === "textarea" ? <textarea id={inputId} required={x.required} maxLength={4000} className="mt-1 min-h-28 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm" value={a[x.id] ?? ""} onChange={(e) => setA({ ...a, [x.id]: e.target.value })} />
            : x.type === "file" ? <div className="mt-1"><input id={inputId} ref={(element) => { fileInputs.current[x.id] = element; }} type="file" required={x.required} multiple={photoUpload && photoCount > 1} accept={photoUpload ? ".png,.jpg,.jpeg,image/png,image/jpeg" : ".pdf,.doc,.docx,image/jpeg,image/png,image/webp"} className="block w-full rounded-md border border-shop-line bg-shop-surface p-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-shop-coral file:px-3 file:py-1.5 file:text-shop-on-coral" onChange={(e) => { const selected = Array.from(e.currentTarget.files ?? []); if (selected.some((fl) => fl.size > 10 * 1024 * 1024)) { setErr("Each file must be under 10 MB."); e.currentTarget.value = ""; const n = { ...files }; delete n[x.id]; setFiles(n); return; } if (photoUpload && selected.some((fl) => !isPhotoUploadMimeType(fl.type))) { setErr("Photos must be PNG, JPG or JPEG images."); e.currentTarget.value = ""; const n = { ...files }; delete n[x.id]; setFiles(n); return; } if (photoUpload && selected.length > photoCount) { setErr(`Upload exactly ${photoCount} photos.`); e.currentTarget.value = ""; const n = { ...files }; delete n[x.id]; setFiles(n); return; } const n = { ...files }; if (selected.length) n[x.id] = selected; else delete n[x.id]; setFiles(n); setErr(""); }} />
              {selectedFiles.length > 0 && <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <ul className="min-w-0 flex-1 space-y-1 text-xs font-normal text-shop-muted">{selectedFiles.map((file, index) => <li key={`${file.name}-${index}`} className="break-all">{file.name}</li>)}</ul>
                <button type="button" aria-label={`Remove selected upload for ${x.label}`} className="shrink-0 self-start text-xs font-semibold text-destructive underline sm:self-auto" onClick={() => { const n = { ...files }; delete n[x.id]; setFiles(n); const input = fileInputs.current[x.id]; if (input) input.value = ""; setErr(""); }}>{selectedFiles.length > 1 ? "Remove all files" : "Remove file"}</button>
              </div>}
              <span className="mt-1 block text-xs font-normal text-shop-muted">{photoUpload ? `PNG, JPG or JPEG; upload ${photoCount} ${photoCount === 1 ? "photo" : "photos"}, up to 10 MB each.` : "PDF, Word or image, up to 10 MB"}</span>
            </div>
              : x.type === "select" ? <select id={inputId} required={x.required} className={inp} value={a[x.id] ?? ""} onChange={(e) => setA({ ...a, [x.id]: e.target.value })}><option value="">Choose…</option>{(x.options ?? []).map((o) => <option key={o}>{o}</option>)}</select>
                : <input id={inputId} required={x.required} maxLength={300} type={x.type === "phone" ? "tel" : x.type} className={inp} value={a[x.id] ?? ""} onChange={(e) => setA({ ...a, [x.id]: e.target.value })} />}
        </div>;
      })}
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={hp} onChange={(e) => setHp(e.target.value)} name="website" />
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
      <Button type="submit" disabled={busy} className="h-11 w-full bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90">{busy ? "Sending…" : "Submit"}</Button>
    </form>
  </Shell>;
}
