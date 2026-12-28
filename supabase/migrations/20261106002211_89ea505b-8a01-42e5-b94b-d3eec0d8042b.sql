CREATE TABLE public.studio_wallets (
  user_id uuid PRIMARY KEY,
  balance integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.studio_wallets TO authenticated;
GRANT ALL ON public.studio_wallets TO service_role;
ALTER TABLE public.studio_wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own studio wallet" ON public.studio_wallets FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.studio_credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  delta integer NOT NULL,
  reason text NOT NULL,
  ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX studio_credit_ledger_user_idx ON public.studio_credit_ledger (user_id, created_at DESC);
GRANT SELECT ON public.studio_credit_ledger TO authenticated;
GRANT ALL ON public.studio_credit_ledger TO service_role;
ALTER TABLE public.studio_credit_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own studio ledger" ON public.studio_credit_ledger FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.studio_credit_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  email text,
  pack_id text NOT NULL,
  credits integer NOT NULL,
  amount numeric(10,2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  method text NOT NULL DEFAULT 'paystack',
  note text,
  status text NOT NULL DEFAULT 'pending',
  provider_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
GRANT SELECT ON public.studio_credit_purchases TO authenticated;
GRANT ALL ON public.studio_credit_purchases TO service_role;
ALTER TABLE public.studio_credit_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own studio purchases" ON public.studio_credit_purchases FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.studio_preferences (
  user_id uuid PRIMARY KEY,
  text_provider text NOT NULL DEFAULT 'auto',
  image_provider text NOT NULL DEFAULT 'auto',
  video_provider text NOT NULL DEFAULT 'auto',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.studio_preferences TO authenticated;
GRANT ALL ON public.studio_preferences TO service_role;
ALTER TABLE public.studio_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own studio prefs" ON public.studio_preferences FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.studio_credits_add(_user uuid, _amount integer, _reason text, _ref text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.studio_wallets (user_id, balance) VALUES (_user, GREATEST(_amount, 0))
  ON CONFLICT (user_id) DO UPDATE SET balance = GREATEST(public.studio_wallets.balance + _amount, 0), updated_at = now();
  INSERT INTO public.studio_credit_ledger (user_id, delta, reason, ref) VALUES (_user, _amount, _reason, _ref);
END $$;

CREATE OR REPLACE FUNCTION public.studio_credits_spend(_user uuid, _amount integer, _reason text, _ref text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ok boolean;
BEGIN
  UPDATE public.studio_wallets SET balance = balance - _amount, updated_at = now()
   WHERE user_id = _user AND balance >= _amount;
  ok := FOUND;
  IF ok THEN
    INSERT INTO public.studio_credit_ledger (user_id, delta, reason, ref) VALUES (_user, -_amount, _reason, _ref);
  END IF;
  RETURN ok;
END $$;

ALTER TABLE public.studio_wallets ADD COLUMN IF NOT EXISTS pass_until timestamptz;

CREATE OR REPLACE FUNCTION public.studio_credits_complete_purchase(_id uuid, _ref text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.studio_credit_purchases;
BEGIN
  UPDATE public.studio_credit_purchases SET status = 'paid', completed_at = now(), provider_ref = COALESCE(_ref, provider_ref)
   WHERE id = _id AND status = 'pending' RETURNING * INTO p;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p.pack_id = 'pass_month' THEN
    INSERT INTO public.studio_wallets (user_id, balance, pass_until) VALUES (p.user_id, 0, now() + interval '30 days')
    ON CONFLICT (user_id) DO UPDATE SET pass_until = GREATEST(COALESCE(public.studio_wallets.pass_until, now()), now()) + interval '30 days', updated_at = now();
    INSERT INTO public.studio_credit_ledger (user_id, delta, reason, ref) VALUES (p.user_id, 0, 'Own-key monthly pass (30 days)', p.id::text);
  ELSE
    PERFORM public.studio_credits_add(p.user_id, p.credits, 'Bought ' || p.credits || ' Studio credits', p.id::text);
  END IF;
  RETURN true;
END $$;

REVOKE EXECUTE ON FUNCTION public.studio_credits_add(uuid, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.studio_credits_spend(uuid, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.studio_credits_complete_purchase(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.studio_credits_add(uuid, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.studio_credits_spend(uuid, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.studio_credits_complete_purchase(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.trg_notify_studio_purchase() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.method = 'manual' AND NEW.status = 'pending' THEN
    PERFORM public.notify_admins('Studio credit payment to confirm', COALESCE(NEW.email, 'A Studio user') || ' says they paid $' || NEW.amount || ' for ' || NEW.credits || ' credits', '/admin/studio-testers');
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.trg_notify_studio_purchase() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER studio_purchase_notify AFTER INSERT ON public.studio_credit_purchases
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_studio_purchase();

ALTER TABLE public.studio_access_requests
  ADD COLUMN IF NOT EXISTS applicant_type text,
  ADD COLUMN IF NOT EXISTS business_type text,
  ADD COLUMN IF NOT EXISTS organization text,
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS social_links text,
  ADD COLUMN IF NOT EXISTS audience_size text,
  ADD COLUMN IF NOT EXISTS content_types text,
  ADD COLUMN IF NOT EXISTS experience text,
  ADD COLUMN IF NOT EXISTS referral text;

CREATE TABLE public.email_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text,
  brand text NOT NULL CHECK (brand IN ('knl_tech','knl_mall','knl_studio')),
  source text NOT NULL CHECK (source IN ('newsletter','import')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email, brand)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_contacts TO authenticated;
GRANT ALL ON public.email_contacts TO service_role;
ALTER TABLE public.email_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage email contacts" ON public.email_contacts FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.email_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL CHECK (brand IN ('knl_tech','knl_mall','knl_studio')),
  name text NOT NULL,
  subject text NOT NULL DEFAULT '',
  preheader text NOT NULL DEFAULT '',
  body_html text NOT NULL DEFAULT '',
  sender_email text,
  audiences text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','sent','failed')),
  scheduled_at timestamptz,
  recipients integer NOT NULL DEFAULT 0,
  brevo_campaign_id bigint,
  stats jsonb,
  error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_campaigns TO authenticated;
GRANT ALL ON public.email_campaigns TO service_role;
ALTER TABLE public.email_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage email campaigns" ON public.email_campaigns FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.gumtree_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  url text NOT NULL,
  price numeric(12,2),
  currency text NOT NULL DEFAULT 'GHS',
  status text NOT NULL DEFAULT 'listed',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gumtree_listings TO authenticated;
GRANT ALL ON public.gumtree_listings TO service_role;
ALTER TABLE public.gumtree_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY gumtree_listings_admin ON public.gumtree_listings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.storefronts ADD COLUMN IF NOT EXISTS sheet_url text;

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

CREATE TABLE public.app_user_connections (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, connector_id text NOT NULL, connection_key_ciphertext text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id, connector_id));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_user_connections TO service_role;
ALTER TABLE public.app_user_connections ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.tiktok_publish_jobs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, partner_id uuid NOT NULL, publish_id text NOT NULL, status text NOT NULL DEFAULT 'PROCESSING', detail text, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.tiktok_publish_jobs TO service_role;
ALTER TABLE public.tiktok_publish_jobs ENABLE ROW LEVEL SECURITY;