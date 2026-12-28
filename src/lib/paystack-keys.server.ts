/**
 * Server-only storage for KnL's own Paystack secret key.
 * Entered by an admin in Admin → Payments, encrypted with the same AES-GCM
 * secret used for Studio provider keys, and never shown again.
 * Falls back to the PAYSTACK_SECRET_KEY environment variable when no key is saved.
 */

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export interface PaystackKeyStatus {
  connected: boolean;
  source: "saved" | "environment" | null;
  secret_last4: string | null;
  verified_at: string | null;
  updated_at: string | null;
}

export async function getPaystackKeyStatus(): Promise<PaystackKeyStatus> {
  const { data } = await (await admin()).from("platform_payment_keys").select("*").eq("provider", "paystack").maybeSingle();
  if (data?.secret_ciphertext) {
    return {
      connected: true,
      source: "saved",
      secret_last4: data.secret_last4 ?? null,
      verified_at: data.verified_at ?? null,
      updated_at: data.updated_at ?? null,
    };
  }
  const env = process.env["PAYSTACK_SECRET_KEY"];
  return {
    connected: !!env,
    source: env ? "environment" : null,
    secret_last4: env ? env.slice(-4) : null,
    verified_at: null,
    updated_at: null,
  };
}

/** Live-check a Paystack secret key against the balance endpoint. */
export async function testPaystackSecret(secret: string): Promise<string> {
  const res = await fetch("https://api.paystack.co/balance", {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const body = await res.text();
  if (!res.ok) {
    let msg = body.slice(0, 200);
    try {
      const j = JSON.parse(body) as { message?: string };
      msg = j.message ?? msg;
    } catch { /* not json */ }
    throw new Error(`Paystack rejected the key: ${msg}`);
  }
  const j = JSON.parse(body) as { data?: { currency?: string }[] };
  const currencies = (j.data ?? []).map((b) => b.currency).filter(Boolean).join(", ");
  return currencies ? `balances in ${currencies}` : "your Paystack account";
}

/**
 * The Paystack secret to use for payments: the saved admin key when present,
 * otherwise the PAYSTACK_SECRET_KEY environment variable.
 */
export async function getPaystackSecret(): Promise<string | null> {
  const { data } = await (await admin()).from("platform_payment_keys").select("secret_ciphertext").eq("provider", "paystack").maybeSingle();
  if (data?.secret_ciphertext) {
    const { decryptKey } = await import("@/lib/studio-providers.server");
    const key = await decryptKey(data.secret_ciphertext).catch(() => null);
    if (key) return key;
  }
  return process.env["PAYSTACK_SECRET_KEY"] ?? null;
}
