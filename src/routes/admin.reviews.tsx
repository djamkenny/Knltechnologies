import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  deleteStoreReview,
  listAdminStoreReviews,
  saveStoreReview,
  type StoreReview,
} from "@/lib/store-reviews.functions";

export const Route = createFileRoute("/admin/reviews")({
  loader: () => listAdminStoreReviews(),
  head: () => ({
    meta: [
      { title: "Customer reviews — KnL Admin" },
      { name: "description", content: "Create and manage customer reviews shown on KnL Mall merchant pages." },
      { property: "og:title", content: "Customer reviews — KnL Admin" },
      { property: "og:description", content: "Create and manage customer reviews shown on KnL Mall merchant pages." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  errorComponent: () => <div className="p-8 text-sm text-muted-foreground">Reviews are unavailable until the approved database update is active.</div>,
  component: ReviewsPage,
});

const emptyForm = {
  id: null as string | null,
  store_id: "",
  service_id: "",
  customer_name: "",
  rating: "5",
  body: "",
  published: true,
};

function ReviewsPage() {
  const { stores, reviews } = Route.useLoaderData();
  const router = useRouter();
  const save = useServerFn(saveStoreReview);
  const remove = useServerFn(deleteStoreReview);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedStore = stores.find((store) => store.id === form.store_id);
  const storeName = useMemo(() => new Map(stores.map((store) => [store.id, store.display_name])), [stores]);

  function edit(review: StoreReview) {
    setForm({
      id: review.id,
      store_id: review.store_id,
      service_id: review.service_id ?? "",
      customer_name: review.customer_name,
      rating: String(review.rating),
      body: review.body,
      published: review.published,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await save({ data: { ...form, service_id: form.service_id || null, rating: Number(form.rating) } });
      if (!result.ok) return setError(result.error);
      setForm(emptyForm);
      await router.invalidate();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this review.");
    } finally {
      setBusy(false);
    }
  }

  async function destroy(id: string) {
    if (!window.confirm("Delete this customer review?")) return;
    setBusy(true);
    const result = await remove({ data: { id } });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    if (form.id === id) setForm(emptyForm);
    await router.invalidate();
  }

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">KnL Mall</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Customer reviews</h1>
          <p className="mt-1 text-sm text-muted-foreground">Publish verified feedback on a merchant or one of its listings.</p>
        </div>
        <span className="font-mono text-xs text-muted-foreground">{reviews.length} records</span>
      </div>

      <form onSubmit={submit} className="mt-6 border border-border">
        <header className="border-b border-border bg-muted/40 px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          {form.id ? "Edit review" : "Add review"}
        </header>
        <div className="grid gap-4 p-4 md:grid-cols-2">
          <Field label="Merchant">
            <select required value={form.store_id} onChange={(event) => setForm((current) => ({ ...current, store_id: event.target.value, service_id: "" }))} className={controlClass}>
              <option value="">Select merchant</option>
              {stores.map((store) => <option key={store.id} value={store.id}>{store.display_name} (@{store.handle})</option>)}
            </select>
          </Field>
          <Field label="Product or service">
            <select value={form.service_id} onChange={(event) => setForm((current) => ({ ...current, service_id: event.target.value }))} className={controlClass} disabled={!selectedStore}>
              <option value="">Store-level review</option>
              {selectedStore?.services.map((service) => <option key={service.id} value={service.id}>{service.title} · {service.kind}</option>)}
            </select>
          </Field>
          <Field label="Customer name">
            <input required maxLength={80} value={form.customer_name} onChange={(event) => setForm((current) => ({ ...current, customer_name: event.target.value }))} className={controlClass} />
          </Field>
          <Field label="Rating">
            <select value={form.rating} onChange={(event) => setForm((current) => ({ ...current, rating: event.target.value }))} className={controlClass}>
              {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} star{rating === 1 ? "" : "s"}</option>)}
            </select>
          </Field>
          <label className="md:col-span-2">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Review</span>
            <textarea required maxLength={1200} rows={4} value={form.body} onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))} className={`${controlClass} mt-1 resize-y`} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.published} onChange={(event) => setForm((current) => ({ ...current, published: event.target.checked }))} />
            Publish on the merchant page
          </label>
          <div className="flex justify-end gap-2">
            {form.id ? <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>Cancel</Button> : null}
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : form.id ? "Update review" : "Add review"}</Button>
          </div>
        </div>
      </form>

      {error ? <p className="mt-4 text-sm text-destructive">{error}</p> : null}

      <section className="mt-6 border border-border">
        <header className="border-b border-border bg-muted/40 px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Review register</header>
        {reviews.length === 0 ? <p className="p-10 text-center text-sm text-muted-foreground">No customer reviews have been added.</p> : (
          <div className="divide-y divide-border">
            {reviews.map((review) => (
              <article key={review.id} className="grid gap-3 p-4 md:grid-cols-[150px_1fr_auto]">
                <div>
                  <p className="text-xs font-semibold">{storeName.get(review.store_id) ?? "Merchant"}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{review.service_title ?? "Store review"}</p>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm">{review.customer_name}</strong>
                    <span className="text-tier2">{"★".repeat(review.rating)}<span className="text-muted-foreground/30">{"★".repeat(5 - review.rating)}</span></span>
                    <span className={review.published ? "text-tier1" : "text-muted-foreground"}>{review.published ? "Published" : "Hidden"}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{review.body}</p>
                </div>
                <div className="flex items-start gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => edit(review)}>Edit</Button>
                  <Button type="button" variant="ghost" size="sm" className="text-destructive" disabled={busy} onClick={() => void destroy(review.id)}>Delete</Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label><span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</span><span className="mt-1 block">{children}</span></label>;
}

const controlClass = "w-full border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary";