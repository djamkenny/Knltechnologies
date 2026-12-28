CREATE TABLE IF NOT EXISTS public.platform_payment_keys (
  provider text PRIMARY KEY,
  secret_ciphertext text,
  secret_last4 text,
  publishable_key text,
  webhook_ciphertext text,
  webhook_last4 text,
  verified_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.platform_payment_keys TO authenticated;
GRANT ALL ON public.platform_payment_keys TO service_role;

ALTER TABLE public.platform_payment_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY platform_payment_keys_admin ON public.platform_payment_keys
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));