import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

async function adminDb() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export const getStripeKeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { getStripeKeyStatus } = await import("@/lib/stripe-keys.server");
    return getStripeKeyStatus();
  });

export const saveStripeKeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      secret_key: z.string().trim().max(300).optional(),
      publishable_key: z.string().trim().max(300).optional(),
      webhook_secret: z.string().trim().max(300).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { encryptKey } = await import("@/lib/studio-providers.server");
    const { getStripeKeyStatus, testStripeSecret } = await import("@/lib/stripe-keys.server");

    const patch: Record<string, unknown> = { provider: "stripe", updated_at: new Date().toISOString() };
    let accountName: string | null = null;

    if (data.secret_key) {
      if (!/^sk_(live|test)_/.test(data.secret_key))
        return { ok: false, error: "That doesn't look like a Stripe secret key — it should start with sk_live_ or sk_test_." };
      try {
        accountName = await testStripeSecret(data.secret_key);
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
      patch["secret_ciphertext"] = await encryptKey(data.secret_key);
      patch["secret_last4"] = data.secret_key.slice(-4);
      patch["verified_at"] = new Date().toISOString();
    }
    if (data.publishable_key) {
      if (!/^pk_(live|test)_/.test(data.publishable_key))
        return { ok: false, error: "That doesn't look like a Stripe publishable key — it should start with pk_live_ or pk_test_." };
      patch["publishable_key"] = data.publishable_key;
    }
    if (data.webhook_secret) {
      if (!data.webhook_secret.startsWith("whsec_"))
        return { ok: false, error: "That doesn't look like a Stripe webhook signing secret — it should start with whsec_." };
      patch["webhook_ciphertext"] = await encryptKey(data.webhook_secret);
      patch["webhook_last4"] = data.webhook_secret.slice(-4);
    }
    if (Object.keys(patch).length <= 2)
      return { ok: false, error: "Paste at least one key to save." };

    const { error } = await (await adminDb()).from("platform_payment_keys").upsert(patch as never);
    if (error) return { ok: false, error: error.message };
    const status = await getStripeKeyStatus();
    return { ok: true, error: null, account: accountName, status };
  });

export const testStripeConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { getStripeSecret, testStripeSecret } = await import("@/lib/stripe-keys.server");
    const secret = await getStripeSecret();
    if (!secret) return { ok: false, error: "No Stripe secret key is saved yet." };
    try {
      const name = await testStripeSecret(secret);
      await (await adminDb()).from("platform_payment_keys")
        .update({ verified_at: new Date().toISOString() }).eq("provider", "stripe");
      return { ok: true, error: null, account: name };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  });

export const removeStripeKeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    await (await adminDb()).from("platform_payment_keys").delete().eq("provider", "stripe");
    return { ok: true };
  });
