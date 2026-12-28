CREATE TABLE public.user_social_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  provider text NOT NULL,
  profile_name text NOT NULL DEFAULT '',
  platform_account_id text NOT NULL DEFAULT '',
  access_token text NOT NULL DEFAULT '',
  refresh_token text,
  expires_at timestamptz,
  status text NOT NULL DEFAULT 'connected',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider, platform_account_id)
);

GRANT ALL ON public.user_social_credentials TO service_role;

ALTER TABLE public.user_social_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "No direct client access to social credentials"
ON public.user_social_credentials
FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);

CREATE TRIGGER user_social_credentials_touch_updated_at
BEFORE UPDATE ON public.user_social_credentials
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.storefronts
  ADD COLUMN IF NOT EXISTS whatsapp_number text,
  ADD COLUMN IF NOT EXISTS notify_rule text NOT NULL DEFAULT 'whatsapp';

DROP POLICY IF EXISTS "Authenticated users can add business milestones" ON public.business_milestones;
DROP POLICY IF EXISTS "Authenticated users can remove business milestones" ON public.business_milestones;
DROP POLICY IF EXISTS "Authenticated users can update business milestones" ON public.business_milestones;
DROP POLICY IF EXISTS "Business milestones are readable by dashboard visitors" ON public.business_milestones;
CREATE POLICY "Admins can manage business milestones" ON public.business_milestones
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated users can add prospects" ON public.prospects;
DROP POLICY IF EXISTS "Authenticated users can remove prospects" ON public.prospects;
DROP POLICY IF EXISTS "Authenticated users can update prospects" ON public.prospects;
DROP POLICY IF EXISTS "Prospects are readable by dashboard visitors" ON public.prospects;
CREATE POLICY "Admins can manage prospects" ON public.prospects
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated users can add onboarding tasks" ON public.onboarding_tasks;
DROP POLICY IF EXISTS "Authenticated users can remove onboarding tasks" ON public.onboarding_tasks;
DROP POLICY IF EXISTS "Authenticated users can update onboarding tasks" ON public.onboarding_tasks;
DROP POLICY IF EXISTS "Onboarding tasks are readable by dashboard visitors" ON public.onboarding_tasks;
CREATE POLICY "Admins can manage onboarding tasks" ON public.onboarding_tasks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated users can add partner revenue" ON public.partner_revenue;
DROP POLICY IF EXISTS "Authenticated users can remove partner revenue" ON public.partner_revenue;
DROP POLICY IF EXISTS "Authenticated users can update partner revenue" ON public.partner_revenue;
DROP POLICY IF EXISTS "Partner revenue is readable by dashboard visitors" ON public.partner_revenue;
CREATE POLICY "Admins can manage partner revenue" ON public.partner_revenue
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated users can add service engagements" ON public.service_engagements;
DROP POLICY IF EXISTS "Authenticated users can remove service engagements" ON public.service_engagements;
DROP POLICY IF EXISTS "Authenticated users can update service engagements" ON public.service_engagements;
DROP POLICY IF EXISTS "Service engagements are readable by dashboard visitors" ON public.service_engagements;
CREATE POLICY "Admins can manage service engagements" ON public.service_engagements
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated users can add service payments" ON public.service_payments;
DROP POLICY IF EXISTS "Authenticated users can remove service payments" ON public.service_payments;
DROP POLICY IF EXISTS "Authenticated users can update service payments" ON public.service_payments;
DROP POLICY IF EXISTS "Service payments are readable by dashboard visitors" ON public.service_payments;
CREATE POLICY "Admins can manage service payments" ON public.service_payments
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated users can add engine access" ON public.engine_access;
DROP POLICY IF EXISTS "Authenticated users can read engine access" ON public.engine_access;
DROP POLICY IF EXISTS "Authenticated users can remove engine access" ON public.engine_access;
DROP POLICY IF EXISTS "Authenticated users can update engine access" ON public.engine_access;
CREATE POLICY "Admins can manage engine access" ON public.engine_access
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

REVOKE SELECT ON public.business_milestones FROM anon;
REVOKE SELECT ON public.prospects FROM anon;
REVOKE SELECT ON public.onboarding_tasks FROM anon;
REVOKE SELECT ON public.partner_revenue FROM anon;
REVOKE SELECT ON public.service_engagements FROM anon;
REVOKE SELECT ON public.service_payments FROM anon;

CREATE TABLE public.account_activations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  verified_at timestamptz NOT NULL,
  notified_at timestamptz,
  notification_status text NOT NULL DEFAULT 'pending' CHECK (notification_status IN ('pending', 'sent', 'suppressed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.account_activations TO service_role;

ALTER TABLE public.account_activations ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER account_activations_touch_updated_at
BEFORE UPDATE ON public.account_activations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Service role manages account activations"
ON public.account_activations
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

ALTER TABLE public.storefronts ADD COLUMN IF NOT EXISTS google_script_url text;

CREATE TABLE public.contact_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  store_id uuid NOT NULL REFERENCES public.storefronts(id) ON DELETE CASCADE,
  service_id uuid REFERENCES public.store_services(id) ON DELETE SET NULL,
  channel text NOT NULL DEFAULT 'whatsapp',
  referrer text
);

CREATE INDEX contact_clicks_store_idx ON public.contact_clicks (store_id, created_at DESC);

GRANT SELECT, INSERT ON public.contact_clicks TO authenticated;
GRANT INSERT ON public.contact_clicks TO anon;
GRANT ALL ON public.contact_clicks TO service_role;

ALTER TABLE public.contact_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can record a contact click"
  ON public.contact_clicks FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Owners and admins can read contact clicks"
  ON public.contact_clicks FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.storefronts s
      WHERE s.id = contact_clicks.store_id AND s.user_id = auth.uid()
    )
  );

ALTER TABLE public.storefronts
  ADD COLUMN IF NOT EXISTS brand_color text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS light_mode boolean NOT NULL DEFAULT false;

ALTER TABLE public.storefronts
  ADD COLUMN IF NOT EXISTS business_type text,
  ADD COLUMN IF NOT EXISTS font_style text NOT NULL DEFAULT 'modern';

ALTER TABLE public.storefronts
  ADD CONSTRAINT storefronts_business_type_length
    CHECK (business_type IS NULL OR char_length(business_type) <= 100),
  ADD CONSTRAINT storefronts_font_style_valid
    CHECK (font_style IN ('modern', 'editorial', 'rounded', 'mono'));

CREATE TABLE public.store_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.storefronts(id) ON DELETE CASCADE,
  service_id uuid REFERENCES public.store_services(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text NOT NULL,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.store_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_reviews TO authenticated;
GRANT ALL ON public.store_reviews TO service_role;

ALTER TABLE public.store_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published reviews are public"
ON public.store_reviews
FOR SELECT
TO anon, authenticated
USING (
  published = true
  AND EXISTS (
    SELECT 1 FROM public.storefronts
    WHERE storefronts.id = store_reviews.store_id
      AND storefronts.published = true
  )
);

CREATE POLICY "Admins can read every review"
ON public.store_reviews
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can create reviews"
ON public.store_reviews
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update reviews"
ON public.store_reviews
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete reviews"
ON public.store_reviews
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER store_reviews_touch_updated_at
BEFORE UPDATE ON public.store_reviews
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX store_reviews_store_published_idx
ON public.store_reviews (store_id, published, created_at DESC);

CREATE INDEX store_reviews_service_idx
ON public.store_reviews (service_id)
WHERE service_id IS NOT NULL;