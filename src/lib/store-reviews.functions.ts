import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

export interface AdminStoreOption {
  id: string;
  display_name: string;
  handle: string;
  services: { id: string; title: string; kind: string }[];
}

export interface StoreReview {
  id: string;
  store_id: string;
  service_id: string | null;
  customer_name: string;
  rating: number;
  body: string;
  published: boolean;
  created_at: string;
  service_title: string | null;
}

const reviewSchema = z.object({
  id: z.string().uuid().nullable().default(null),
  store_id: z.string().uuid(),
  service_id: z.string().uuid().nullable().default(null),
  customer_name: z.string().trim().min(1, "Add the customer's name.").max(80),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(3, "Add the review message.").max(1200),
  published: z.boolean().default(true),
});

export const listAdminStoreReviews = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ stores: AdminStoreOption[]; reviews: StoreReview[] }> => {
    await requireAdminScope(context.supabase, context.userId);
    const db = context.supabase as any;
    const [{ data: stores, error: storeError }, { data: services, error: serviceError }, { data: reviews, error: reviewError }] =
      await Promise.all([
        db.from("storefronts").select("id, display_name, handle").order("display_name"),
        db.from("store_services").select("id, store_id, title, kind").order("title"),
        db.from("store_reviews").select("id, store_id, service_id, customer_name, rating, body, published, created_at").order("created_at", { ascending: false }),
      ]);
    const error = storeError ?? serviceError ?? reviewError;
    if (error) throw new Error(error.message);
    const serviceRows = (services ?? []) as { id: string; store_id: string; title: string; kind: string }[];
    return {
      stores: ((stores ?? []) as { id: string; display_name: string; handle: string }[]).map((store) => ({
        ...store,
        services: serviceRows.filter((service) => service.store_id === store.id).map(({ id, title, kind }) => ({ id, title, kind })),
      })),
      reviews: ((reviews ?? []) as Omit<StoreReview, "service_title">[]).map((review) => ({
        ...review,
        service_title: serviceRows.find((service) => service.id === review.service_id)?.title ?? null,
      })),
    };
  });

export const saveStoreReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => reviewSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const db = context.supabase as any;
    if (data.service_id) {
      const { data: service } = await db.from("store_services").select("store_id").eq("id", data.service_id).maybeSingle();
      if (!service || service.store_id !== data.store_id) return { ok: false, error: "That listing does not belong to the selected merchant." };
    }
    const payload = {
      store_id: data.store_id,
      service_id: data.service_id,
      customer_name: data.customer_name,
      rating: data.rating,
      body: data.body,
      published: data.published,
    };
    const query = data.id
      ? db.from("store_reviews").update(payload).eq("id", data.id)
      : db.from("store_reviews").insert(payload);
    const { error } = await query;
    return error ? { ok: false, error: error.message } : { ok: true, error: null };
  });

export const deleteStoreReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const db = context.supabase as any;
    const { error } = await db.from("store_reviews").delete().eq("id", data.id);
    return error ? { ok: false, error: error.message } : { ok: true, error: null };
  });
