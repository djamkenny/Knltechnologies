import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

async function adminDb() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export const getPaystackKeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { getPaystackKeyStatus } = await import("@/lib/paystack-keys.server");
    return getPaystackKeyStatus();
  });

export const savePaystackKeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ secret_key: z.string().trim().min(10).max(300) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    if (!/^sk_(live|test)_/.test(data.secret_key))
      return { ok: false, error: "That doesn't look like a Paystack secret key — it should start with sk_live_ or sk_test_." };
    const { encryptKey } = await import("@/lib/studio-providers.server");
    const { getPaystackKeyStatus, testPaystackSecret } = await import("@/lib/paystack-keys.server");
    let account: string;
    try {
      account = await testPaystackSecret(data.secret_key);
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
    const now = new Date().toISOString();
    const { error } = await (await adminDb()).from("platform_payment_keys").upsert({
      provider: "paystack",
      secret_ciphertext: await encryptKey(data.secret_key),
      secret_last4: data.secret_key.slice(-4),
      verified_at: now,
      updated_at: now,
    } as never);
    if (error) return { ok: false, error: error.message };
    const status = await getPaystackKeyStatus();
    return { ok: true, error: null, account, status };
  });

export const testPaystackConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { getPaystackSecret, testPaystackSecret } = await import("@/lib/paystack-keys.server");
    const secret = await getPaystackSecret();
    if (!secret) return { ok: false, error: "No Paystack secret key is saved or configured." };
    try {
      const account = await testPaystackSecret(secret);
      await (await adminDb()).from("platform_payment_keys")
        .update({ verified_at: new Date().toISOString() }).eq("provider", "paystack");
      return { ok: true, error: null, account };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  });

export const removePaystackKeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    await (await adminDb()).from("platform_payment_keys").delete().eq("provider", "paystack");
    return { ok: true };
  });
