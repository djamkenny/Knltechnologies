import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { workerProfileSchema, paymentDestination } from "./worker-profile";

export const getMyWorkerProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("worker_profiles").select("*").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Could not load your account details.");
    return { profile: data, email: (context.claims as { email?: string }).email ?? "" };
  });

export const saveMyWorkerProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => workerProfileSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { method: _method, ...destination } = paymentDestination(data);
    const { error } = await context.supabase.from("worker_profiles").upsert({ ...data, ...destination, user_id: context.userId, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) throw new Error("Could not save your details. Make sure you have joined the team.");
    return { ok: true };
  });

export const listWorkerProfiles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const [{ data: profiles, error }, { data: team, error: teamError }] = await Promise.all([
      context.supabase.from("worker_profiles").select("*").order("full_name"),
      context.supabase.from("client_team").select("user_id, name, email").not("user_id", "is", null),
    ]);
    if (error || teamError) throw new Error("Could not load worker payment details.");
    const unique = new Map((team ?? []).filter((m) => m.user_id).map((m) => [m.user_id, m]));
    return [...unique.values()].map((m) => ({ ...m, profile: profiles?.find((p) => p.user_id === m.user_id) ?? null }));
  });