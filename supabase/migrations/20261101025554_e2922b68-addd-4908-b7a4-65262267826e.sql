CREATE TABLE public.brand_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL UNIQUE REFERENCES public.partners(id) ON DELETE CASCADE,
  brand_name text NOT NULL DEFAULT '',
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  industry text NOT NULL DEFAULT '',
  audience text NOT NULL DEFAULT '',
  voice text NOT NULL DEFAULT '',
  tone text NOT NULL DEFAULT 'professional',
  value_props text NOT NULL DEFAULT '',
  keywords text NOT NULL DEFAULT '',
  hashtags text NOT NULL DEFAULT '',
  banned_words text NOT NULL DEFAULT '',
  default_cta text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  handles jsonb NOT NULL DEFAULT '{}'::jsonb,
  emoji_use text NOT NULL DEFAULT 'light',
  language text NOT NULL DEFAULT 'English',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.brand_profiles TO authenticated;
GRANT ALL ON public.brand_profiles TO service_role;
ALTER TABLE public.brand_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "brand read own" ON public.brand_profiles FOR SELECT TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "brand insert own" ON public.brand_profiles FOR INSERT TO authenticated
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "brand update own" ON public.brand_profiles FOR UPDATE TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "brand delete admin" ON public.brand_profiles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER brand_profiles_touch_updated_at BEFORE UPDATE ON public.brand_profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.content_credits (
  partner_id uuid PRIMARY KEY REFERENCES public.partners(id) ON DELETE CASCADE,
  free_allowance integer NOT NULL DEFAULT 10,
  free_used integer NOT NULL DEFAULT 0,
  credits_balance integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.content_credits TO authenticated;
GRANT ALL ON public.content_credits TO service_role;
ALTER TABLE public.content_credits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "credits read own" ON public.content_credits FOR SELECT TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER content_credits_touch_updated_at BEFORE UPDATE ON public.content_credits
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.credit_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  pack text NOT NULL,
  credits integer NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  status text NOT NULL DEFAULT 'requested',
  reference text,
  notes text,
  requested_by uuid,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.credit_orders TO authenticated;
GRANT ALL ON public.credit_orders TO service_role;
ALTER TABLE public.credit_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "credit orders read own" ON public.credit_orders FOR SELECT TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER credit_orders_touch_updated_at BEFORE UPDATE ON public.credit_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.social_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  platform text NOT NULL,
  account_label text NOT NULL,
  handle text,
  target_ref text,
  publish_mode text NOT NULL DEFAULT 'engine',
  webhook_url text,
  status text NOT NULL DEFAULT 'connected',
  last_error text,
  last_published_at timestamptz,
  created_by uuid
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_channels TO authenticated;
GRANT ALL ON public.social_channels TO service_role;
ALTER TABLE public.social_channels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Account members manage their social channels"
  ON public.social_channels FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER social_channels_touch_updated_at
  BEFORE UPDATE ON public.social_channels
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.social_channel_secrets (
  channel_id uuid PRIMARY KEY REFERENCES public.social_channels(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  credentials jsonb NOT NULL DEFAULT '{}'::jsonb
);

GRANT ALL ON public.social_channel_secrets TO service_role;
ALTER TABLE public.social_channel_secrets ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER social_channel_secrets_touch_updated_at
  BEFORE UPDATE ON public.social_channel_secrets
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.social_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  content_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  channel_id uuid REFERENCES public.social_channels(id) ON DELETE SET NULL,
  platform text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  external_url text,
  error text
);

GRANT SELECT ON public.social_publications TO authenticated;
GRANT ALL ON public.social_publications TO service_role;
ALTER TABLE public.social_publications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Account members read their publications"
  ON public.social_publications FOR SELECT TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

CREATE INDEX social_publications_content_idx ON public.social_publications(content_id);
CREATE INDEX social_channels_partner_idx ON public.social_channels(partner_id);

CREATE TABLE public.social_oauth_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL UNIQUE,
  platform text NOT NULL,
  partner_id uuid NOT NULL,
  user_id uuid NOT NULL,
  code_verifier text,
  redirect_uri text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '15 minutes',
  consumed_at timestamptz
);
GRANT ALL ON public.social_oauth_states TO service_role;
ALTER TABLE public.social_oauth_states ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.social_channels
  ADD COLUMN IF NOT EXISTS connected_via text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS token_expires_at timestamptz;

CREATE TABLE public.meta_platform_settings (
  id text NOT NULL PRIMARY KEY DEFAULT 'default',
  app_id text NOT NULL DEFAULT '',
  app_secret text NOT NULL DEFAULT '',
  long_lived_token text NOT NULL DEFAULT '',
  facebook_page_id text NOT NULL DEFAULT '',
  instagram_user_id text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.meta_platform_settings TO service_role;

ALTER TABLE public.meta_platform_settings ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER meta_platform_settings_touch_updated_at
BEFORE UPDATE ON public.meta_platform_settings
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.platform_api_settings (
  platform TEXT PRIMARY KEY,
  client_id TEXT NOT NULL DEFAULT '',
  client_secret TEXT NOT NULL DEFAULT '',
  access_token TEXT NOT NULL DEFAULT '',
  refresh_token TEXT NOT NULL DEFAULT '',
  target_ref TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.platform_api_settings TO service_role;
ALTER TABLE public.platform_api_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.webhook_deliveries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'webhook',
  post_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  platforms TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_error TEXT,
  results JSONB NOT NULL DEFAULT '{}'::jsonb,
  log JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX webhook_deliveries_due_idx ON public.webhook_deliveries (status, next_attempt_at);
CREATE INDEX webhook_deliveries_created_idx ON public.webhook_deliveries (created_at DESC);

GRANT ALL ON public.webhook_deliveries TO service_role;

ALTER TABLE public.webhook_deliveries ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.waitlist_signups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  company TEXT,
  phone TEXT,
  country TEXT NOT NULL DEFAULT 'Ghana',
  plan_interest TEXT,
  source_tag TEXT NOT NULL DEFAULT 'waitlist',
  notes TEXT,
  converted_to_prospect_id UUID REFERENCES public.prospects(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.waitlist_signups TO authenticated;
GRANT ALL ON public.waitlist_signups TO service_role;

ALTER TABLE public.waitlist_signups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage waitlist" ON public.waitlist_signups
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_waitlist_signups_updated_at
  BEFORE UPDATE ON public.waitlist_signups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();