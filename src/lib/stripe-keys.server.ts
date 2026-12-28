/**
 * Server-only storage for KnL's own Stripe account keys.
 * Keys are entered by an admin in Admin → Payments, encrypted with the same
 * AES-GCM secret used for Studio provider keys, and never shown again.
 */

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export interface StripeKeyStatus {
  connected: boolean;
  secret_last4: string | null;
  publishable_key: string | null;
  webhook_last4: string | null;
  verified_at: string | null;
  updated_at: string | null;
}

export async function getStripeKeyStatus(): Promise<StripeKeyStatus> {
  const { data } = await (await admin()).from("platform_payment_keys").select("*").eq("provider", "stripe").maybeSingle();
  return {
    connected: !!data?.secret_ciphertext,
    secret_last4: data?.secret_last4 ?? null,
    publishable_key: data?.publishable_key ?? null,
    webhook_last4: data?.webhook_last4 ?? null,
    verified_at: data?.verified_at ?? null,
    updated_at: data?.updated_at ?? null,
  };
}

/** Live-check a Stripe secret key against the account endpoint. */
export async function testStripeSecret(secret: string): Promise<string> {
  const res = await fetch("https://api.stripe.com/v1/account", {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const body = await res.text();
  if (!res.ok) {
    let msg = body.slice(0, 200);
    try {
      const j = JSON.parse(body) as { error?: { message?: string } };
      msg = j.error?.message ?? msg;
    } catch { /* not json */ }
    throw new Error(`Stripe rejected the key: ${msg}`);
  }
  const account = JSON.parse(body) as { id?: string; email?: string; business_profile?: { name?: string } };
  return account.business_profile?.name ?? account.email ?? account.id ?? "your Stripe account";
}

/** Decrypt and return the saved Stripe secret key, or null when none is saved. */
export async function getStripeSecret(): Promise<string | null> {
  const { data } = await (await admin()).from("platform_payment_keys").select("secret_ciphertext").eq("provider", "stripe").maybeSingle();
  if (!data?.secret_ciphertext) return null;
  const { decryptKey } = await import("@/lib/studio-providers.server");
  return decryptKey(data.secret_ciphertext).catch(() => null);
}

/** Decrypt and return the saved Stripe webhook signing secret, or null. */
export async function getStripeWebhookSecret(): Promise<string | null> {
  const { data } = await (await admin()).from("platform_payment_keys").select("webhook_ciphertext").eq("provider", "stripe").maybeSingle();
  if (!data?.webhook_ciphertext) return null;
  const { decryptKey } = await import("@/lib/studio-providers.server");
  return decryptKey(data.webhook_ciphertext).catch(() => null);
}
