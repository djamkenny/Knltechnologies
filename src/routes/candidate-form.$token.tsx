import { useState } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { type CandidateFormField } from "@/lib/candidate-forms";
import {
  getApplicantPublicForm,
  submitApplicantPublicForm,
} from "@/lib/hr-candidate-forms.functions";

export const Route = createFileRoute("/candidate-form/$token")({
  loader: async ({ params }) => {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        params.token,
      )
    ) {
      throw notFound();
    }
    const form = await getApplicantPublicForm({ data: { token: params.token } });
    if (!form) throw notFound();
    return form;
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: loaderData.title },
          { name: "description", content: loaderData.description || loaderData.title },
          { name: "robots", content: "noindex,nofollow" },
        ]
      : [{ title: "Applicant form" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  errorComponent: () => (
    <Shell>
      <p role="alert" className="text-sm text-destructive">
        Could not load this applicant form. Please try again later.
      </p>
    </Shell>
  ),
  notFoundComponent: () => (
    <Shell>
      <h1 className="font-shop-display text-2xl font-bold">Form not available</h1>
      <p className="mt-2 text-sm text-shop-muted">
        This applicant form is closed or the link is incorrect.
      </p>
    </Shell>
  ),
  component: ApplicantForm,
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-shop-soft px-4 py-10">
      <div className="mx-auto max-w-xl rounded-xl border border-shop-line bg-shop-surface p-5 sm:p-8">
        {children}
      </div>
    </main>
  );
}

const input = "mt-1 h-11 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";

function ApplicantForm() {
  const form = Route.useLoaderData();
  const { token } = Route.useParams();
  const submit = useServerFn(submitApplicantPublicForm);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(form.submitted);

  if (submitted) {
    return (
      <Shell>
        <h1 className="font-shop-display text-2xl font-bold">Thank you</h1>
        <p className="mt-2 text-sm text-shop-muted">
          Your response has been saved to your applicant record.
        </p>
      </Shell>
    );
  }

  const updateAnswer = (field: CandidateFormField, value: string) =>
    setAnswers((current) => ({ ...current, [field.id]: value }));

  return (
    <Shell>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">
        CareerEdu Personnel
      </p>
      <h1 className="mt-1 font-shop-display text-2xl font-bold">{form.title}</h1>
      {form.description && (
        <p className="mt-2 whitespace-pre-line text-sm text-shop-muted">{form.description}</p>
      )}
      <form
        className="mt-5 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          try {
            const result = await submit({ data: { token, answers } });
            if (result.ok) setSubmitted(true);
            else setError(result.error);
          } catch (reason) {
            setError(
              reason instanceof Error ? reason.message : "Could not send your response. Try again.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {form.fields.map((field) => (
          <label key={field.id} className="block text-sm font-semibold">
            {field.label}
            {field.required && <span className="text-destructive"> *</span>}
            {field.type === "textarea" ? (
              <textarea
                required={field.required}
                maxLength={4000}
                className="mt-1 min-h-28 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm"
                value={answers[field.id] ?? ""}
                onChange={(event) => updateAnswer(field, event.currentTarget.value)}
              />
            ) : field.type === "select" ? (
              <select
                required={field.required}
                className={input}
                value={answers[field.id] ?? ""}
                onChange={(event) => updateAnswer(field, event.currentTarget.value)}
              >
                <option value="">Choose…</option>
                {(field.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                required={field.required}
                maxLength={300}
                type={field.type === "phone" ? "tel" : field.type}
                className={input}
                value={answers[field.id] ?? ""}
                onChange={(event) => updateAnswer(field, event.currentTarget.value)}
              />
            )}
          </label>
        ))}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="h-11 w-full">
          {busy ? "Sending…" : "Submit response"}
        </Button>
      </form>
    </Shell>
  );
}
