import { useRef, useState } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { getPublicApplicationUpdate, submitApplicationUpdate } from "@/lib/recruit.functions";
import {
  isPhotoUploadField,
  isPhotoUploadMimeType,
  photoUploadCount,
  type FormField,
} from "@/lib/recruit";

export const Route = createFileRoute("/application-update/$token")({
  loader: async ({ params }) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.token)) {
      throw notFound();
    }
    const update = await getPublicApplicationUpdate({ data: { token: params.token } });
    if (!update) throw notFound();
    return update;
  },
  head: () => ({
    meta: [{ title: "Update your application" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  notFoundComponent: () => (
    <UpdateShell>
      <h1 className="font-shop-display text-2xl font-bold">Update link unavailable</h1>
      <p className="mt-2 text-sm text-shop-muted">
        This application update link has expired, was already used, or is incorrect. Contact the
        recruitment team for a new link.
      </p>
    </UpdateShell>
  ),
  errorComponent: () => (
    <UpdateShell>
      <h1 className="font-shop-display text-2xl font-bold">Could not load the update</h1>
      <p className="mt-2 text-sm text-shop-muted">
        Please refresh the page or contact the recruitment team.
      </p>
    </UpdateShell>
  ),
  component: PublicApplicationUpdate,
});

function UpdateShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-shop-soft px-4 py-10">
      <div className="mx-auto max-w-xl rounded-xl border border-shop-line bg-shop-surface p-5 sm:p-8">
        {children}
      </div>
    </main>
  );
}

const inputClass =
  "mt-1 h-11 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";
const allowedFileTypes = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "image/webp",
];

function PublicApplicationUpdate() {
  return <ApplicationUpdateForm update={Route.useLoaderData()} token={Route.useParams().token} />;
}

export function ApplicationUpdateForm({
  update,
  token,
}: {
  update: NonNullable<Awaited<ReturnType<typeof getPublicApplicationUpdate>>>;
  token: string;
}) {
  const submit = useServerFn(submitApplicationUpdate);
  const [answers, setAnswers] = useState<Record<string, string>>(update.answers);
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  if (done) {
    return (
      <UpdateShell>
        <h1 className="font-shop-display text-2xl font-bold">Application updated</h1>
        <p className="mt-2 text-sm text-shop-muted">
          Thank you, {update.candidate_name}. Your requested corrections have been sent to{" "}
          {update.agency_name || "the recruitment team"}.
        </p>
      </UpdateShell>
    );
  }

  return (
    <UpdateShell>
      {update.agency_name && (
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">
          {update.agency_name}
        </p>
      )}
      <h1 className="mt-1 font-shop-display text-2xl font-bold">Update your application</h1>
      <p className="mt-2 text-sm text-shop-muted">
        Hello {update.candidate_name}. The recruitment team needs you to correct the selected items
        in your {update.title.toLowerCase()}.
      </p>
      <section
        aria-label="Update instructions"
        className="mt-4 rounded-lg border border-tier2/40 bg-tier2/10 p-3"
      >
        <h2 className="text-sm font-semibold">What needs to be updated</h2>
        <p className="mt-1 whitespace-pre-line text-sm">{update.instructions}</p>
      </section>
      <p className="mt-3 text-xs text-shop-muted">
        Only the questions shown below will change. Your other application answers will stay as they
        are. Submit this one-time link by {new Date(update.expires_at).toLocaleString()}.
      </p>
      <form
        className="mt-5 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          try {
            const formData = new FormData();
            const textAnswers = Object.fromEntries(
              update.fields
                .filter((field: FormField) => field.type !== "file")
                .map((field: FormField) => [field.id, answers[field.id] ?? ""]),
            );
            formData.append("payload", JSON.stringify({ token, answers: textAnswers, website }));
            for (const [fieldId, selected] of Object.entries(files)) {
              for (const file of selected) formData.append(`file:${fieldId}`, file);
            }
            const result = await submit({ data: formData });
            if (result.ok) setDone(true);
            else setError(result.error);
          } catch {
            setError("Could not send your updates. Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {update.fields.map((field: FormField) => {
          const isPhoto = isPhotoUploadField(field);
          const photoCount = photoUploadCount(field);
          const inputId = `update-field-${field.id}`;
          const selectedFiles = files[field.id] ?? [];
          const currentAnswer = update.answers[field.id] ?? "";
          return (
            <div key={field.id} className="text-sm font-semibold">
              <label htmlFor={inputId}>
                {field.label}
                {(field.required || field.type === "file") && (
                  <span className="text-destructive"> *</span>
                )}
              </label>
              {field.type === "textarea" ? (
                <textarea
                  id={inputId}
                  required={field.required}
                  maxLength={4000}
                  className="mt-1 min-h-28 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm font-normal"
                  value={answers[field.id] ?? ""}
                  onChange={(event) => setAnswers({ ...answers, [field.id]: event.target.value })}
                />
              ) : field.type === "select" ? (
                <select
                  id={inputId}
                  required={field.required}
                  className={inputClass}
                  value={answers[field.id] ?? ""}
                  onChange={(event) => setAnswers({ ...answers, [field.id]: event.target.value })}
                >
                  <option value="">Choose…</option>
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : field.type === "file" ? (
                <div className="mt-1">
                  {currentAnswer.startsWith("File: ") && (
                    <p className="mb-1 text-xs font-normal text-shop-muted">
                      Current upload: {currentAnswer.slice(6)}
                    </p>
                  )}
                  <input
                    id={inputId}
                    ref={(element) => {
                      fileInputs.current[field.id] = element;
                    }}
                    type="file"
                    required
                    multiple={isPhoto && photoCount > 1}
                    accept={
                      isPhoto
                        ? ".png,.jpg,.jpeg,image/png,image/jpeg"
                        : ".pdf,.doc,.docx,image/jpeg,image/png,image/webp"
                    }
                    className="block w-full rounded-md border border-shop-line bg-shop-surface p-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-shop-coral file:px-3 file:py-1.5 file:text-shop-on-coral"
                    onChange={(event) => {
                      const chosen = Array.from(event.currentTarget.files ?? []);
                      if (chosen.some((file) => file.size > 10 * 1024 * 1024)) {
                        setError("Each file must be under 10 MB.");
                        event.currentTarget.value = "";
                        setFiles((current) => {
                          const next = { ...current };
                          delete next[field.id];
                          return next;
                        });
                        return;
                      }
                      if (
                        isPhoto
                          ? chosen.some((file) => !isPhotoUploadMimeType(file.type))
                          : chosen.some((file) => !allowedFileTypes.includes(file.type))
                      ) {
                        setError(
                          isPhoto
                            ? "Photos must be PNG, JPG or JPEG images."
                            : "Upload a PDF, Word document or supported image.",
                        );
                        event.currentTarget.value = "";
                        setFiles((current) => {
                          const next = { ...current };
                          delete next[field.id];
                          return next;
                        });
                        return;
                      }
                      if (isPhoto && chosen.length > 0 && chosen.length !== photoCount) {
                        setError(`Upload exactly ${photoCount} photos.`);
                        event.currentTarget.value = "";
                        setFiles((current) => {
                          const next = { ...current };
                          delete next[field.id];
                          return next;
                        });
                        return;
                      }
                      setFiles((current) => ({ ...current, [field.id]: chosen }));
                      setError("");
                    }}
                  />
                  {selectedFiles.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs font-normal text-shop-muted">
                      {selectedFiles.map((file, index) => (
                        <li key={`${file.name}-${index}`} className="break-all">
                          {file.name}
                        </li>
                      ))}
                    </ul>
                  )}
                  <span className="mt-1 block text-xs font-normal text-shop-muted">
                    {isPhoto
                      ? `PNG, JPG or JPEG; upload ${photoCount} ${photoCount === 1 ? "photo" : "photos"}, up to 10 MB each.`
                      : "PDF, Word or image, up to 10 MB"}
                  </span>
                </div>
              ) : (
                <input
                  id={inputId}
                  required={field.required}
                  maxLength={300}
                  type={field.type === "phone" ? "tel" : field.type}
                  className={inputClass}
                  value={answers[field.id] ?? ""}
                  onChange={(event) => setAnswers({ ...answers, [field.id]: event.target.value })}
                />
              )}
            </div>
          );
        })}
        <input
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
          name="website"
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          type="submit"
          disabled={busy}
          className="h-11 w-full bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90"
        >
          {busy ? "Sending updates…" : "Submit corrected application"}
        </Button>
      </form>
    </UpdateShell>
  );
}
