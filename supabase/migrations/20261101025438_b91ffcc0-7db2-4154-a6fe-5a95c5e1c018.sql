ALTER TABLE public.storefronts
  ADD COLUMN IF NOT EXISTS card_style text NOT NULL DEFAULT 'holo',
  ADD COLUMN IF NOT EXISTS music_autoplay boolean NOT NULL DEFAULT true;

ALTER TABLE public.storefronts DROP CONSTRAINT IF EXISTS storefronts_card_style_check;
ALTER TABLE public.storefronts ADD CONSTRAINT storefronts_card_style_check
  CHECK (card_style IN ('holo','orbit','monolith','shard'));

ALTER TABLE public.storefronts DROP CONSTRAINT IF EXISTS storefronts_card_style_check;
ALTER TABLE public.storefronts ADD CONSTRAINT storefronts_card_style_check
  CHECK (card_style IN ('holo','orbit','monolith','shard','prism','circuit','veil','terminal'));

ALTER TABLE public.store_services
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'service',
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS stock integer,
  ADD COLUMN IF NOT EXISTS condition text;

ALTER TABLE public.store_services
  DROP CONSTRAINT IF EXISTS store_services_kind_check;
ALTER TABLE public.store_services
  ADD CONSTRAINT store_services_kind_check CHECK (kind IN ('service','product'));

ALTER TABLE public.store_services
  DROP CONSTRAINT IF EXISTS store_services_condition_check;
ALTER TABLE public.store_services
  ADD CONSTRAINT store_services_condition_check CHECK (condition IS NULL OR condition IN ('new','refurbished','used'));

ALTER TABLE public.store_services
  DROP CONSTRAINT IF EXISTS store_services_stock_check;
ALTER TABLE public.store_services
  ADD CONSTRAINT store_services_stock_check CHECK (stock IS NULL OR stock >= 0);

ALTER TABLE public.store_services
  ADD COLUMN IF NOT EXISTS images text[] NOT NULL DEFAULT '{}'::text[];

UPDATE public.store_services
SET images = ARRAY[image_url]
WHERE image_url IS NOT NULL AND coalesce(array_length(images, 1), 0) = 0;

CREATE POLICY "store media owner read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "store media owner insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "store media owner update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "store media owner delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text);

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS owner_user_id uuid,
  ADD COLUMN IF NOT EXISTS store_id uuid REFERENCES public.storefronts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS listing_id uuid REFERENCES public.store_services(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS leads_owner_user_id_idx ON public.leads(owner_user_id);
CREATE INDEX IF NOT EXISTS leads_store_id_idx ON public.leads(store_id);

CREATE POLICY "Sellers can view requests for their storefront"
ON public.leads
FOR SELECT
TO authenticated
USING (owner_user_id = auth.uid());

ALTER TABLE public.partners
  ADD COLUMN IF NOT EXISTS is_internal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS goals text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS priorities text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS team_size text,
  ADD COLUMN IF NOT EXISTS monthly_leads text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS onboarding_stage text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS onboarded_at timestamptz;

UPDATE public.partners SET is_internal = true, onboarding_stage = 'complete', onboarded_at = now()
WHERE slug = 'knl-technology';

ALTER TABLE public.payment_schedules
  ADD COLUMN IF NOT EXISTS reference text,
  ADD COLUMN IF NOT EXISTS declared_at timestamptz,
  ADD COLUMN IF NOT EXISTS period date;

INSERT INTO public.user_roles (user_id, role)
VALUES ('5fc58694-faa2-41f0-9fe7-e44b4551234c', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL;
ALTER TABLE public.engine_events ADD COLUMN IF NOT EXISTS partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE;
ALTER TABLE public.integrations ADD COLUMN IF NOT EXISTS partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE;
ALTER TABLE public.integration_credentials ADD COLUMN IF NOT EXISTS partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE;

UPDATE public.integrations SET partner_id = 'f6bbcbd3-640f-4a3e-bb8e-4a9574d22f50' WHERE partner_id IS NULL;
UPDATE public.integration_credentials SET partner_id = 'f6bbcbd3-640f-4a3e-bb8e-4a9574d22f50' WHERE partner_id IS NULL;
UPDATE public.engine_events e SET partner_id = l.partner_id FROM public.leads l WHERE e.lead_id = l.id AND e.partner_id IS NULL;

ALTER TABLE public.integrations DROP CONSTRAINT IF EXISTS integrations_kind_provider_key;
DROP INDEX IF EXISTS public.integrations_kind_provider_key;
CREATE UNIQUE INDEX IF NOT EXISTS integrations_partner_kind_provider_key
  ON public.integrations (partner_id, kind, provider);

ALTER TABLE public.integration_credentials DROP CONSTRAINT IF EXISTS integration_credentials_kind_provider_key;
DROP INDEX IF EXISTS public.integration_credentials_kind_provider_key;
CREATE UNIQUE INDEX IF NOT EXISTS integration_credentials_partner_kind_provider_key
  ON public.integration_credentials (partner_id, kind, provider);

CREATE INDEX IF NOT EXISTS leads_partner_id_idx ON public.leads (partner_id);
CREATE INDEX IF NOT EXISTS leads_owner_user_id_idx ON public.leads (owner_user_id);
CREATE INDEX IF NOT EXISTS engine_events_partner_id_idx ON public.engine_events (partner_id);

UPDATE public.engine_settings SET id = 'f6bbcbd3-640f-4a3e-bb8e-4a9574d22f50' WHERE id = 'default';

DROP POLICY IF EXISTS "Leads are readable by dashboard visitors" ON public.leads;
CREATE POLICY "Own account leads are readable" ON public.leads FOR SELECT TO authenticated
USING (owner_user_id = auth.uid() OR (partner_id IS NOT NULL AND partner_id = public.current_partner_id()) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Engine events are readable by dashboard visitors" ON public.engine_events;
CREATE POLICY "Own account engine events are readable" ON public.engine_events FOR SELECT TO authenticated
USING ((partner_id IS NOT NULL AND partner_id = public.current_partner_id()) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Integrations are readable by dashboard visitors" ON public.integrations;
DROP POLICY IF EXISTS "Authenticated users can add integrations" ON public.integrations;
DROP POLICY IF EXISTS "Authenticated users can update integrations" ON public.integrations;
DROP POLICY IF EXISTS "Authenticated users can remove integrations" ON public.integrations;
CREATE POLICY "Own account integrations" ON public.integrations FOR ALL TO authenticated
USING ((partner_id IS NOT NULL AND partner_id = public.current_partner_id()) OR public.has_role(auth.uid(), 'admin'))
WITH CHECK ((partner_id IS NOT NULL AND partner_id = public.current_partner_id()) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Engine settings are readable by dashboard visitors" ON public.engine_settings;
DROP POLICY IF EXISTS "Authenticated users can create engine settings" ON public.engine_settings;
DROP POLICY IF EXISTS "Authenticated users can update engine settings" ON public.engine_settings;
CREATE POLICY "Own account engine settings" ON public.engine_settings FOR ALL TO authenticated
USING (id = public.current_partner_id()::text OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (id = public.current_partner_id()::text OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Content is readable by dashboard visitors" ON public.content_items;
DROP POLICY IF EXISTS "Authenticated users can add content" ON public.content_items;
DROP POLICY IF EXISTS "Authenticated users can update content" ON public.content_items;
DROP POLICY IF EXISTS "Authenticated users can remove content" ON public.content_items;
CREATE POLICY "Own account content" ON public.content_items FOR ALL TO authenticated
USING ((partner_id IS NOT NULL AND partner_id = public.current_partner_id()) OR public.has_role(auth.uid(), 'admin'))
WITH CHECK ((partner_id IS NOT NULL AND partner_id = public.current_partner_id()) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Partners are readable by dashboard visitors" ON public.partners;
DROP POLICY IF EXISTS "Authenticated users can add partners" ON public.partners;
DROP POLICY IF EXISTS "Authenticated users can update partners" ON public.partners;
DROP POLICY IF EXISTS "Authenticated users can remove partners" ON public.partners;
CREATE POLICY "Own account is readable" ON public.partners FOR SELECT TO authenticated
USING (id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage accounts" ON public.partners FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Payment schedules are readable by dashboard visitors" ON public.payment_schedules;
DROP POLICY IF EXISTS "Authenticated users can add payment schedules" ON public.payment_schedules;
DROP POLICY IF EXISTS "Authenticated users can update payment schedules" ON public.payment_schedules;
DROP POLICY IF EXISTS "Authenticated users can remove payment schedules" ON public.payment_schedules;
CREATE POLICY "Own account invoices" ON public.payment_schedules FOR ALL TO authenticated
USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Service requests are readable by dashboard visitors" ON public.service_requests;
DROP POLICY IF EXISTS "Authenticated users can add service requests" ON public.service_requests;
DROP POLICY IF EXISTS "Authenticated users can update service requests" ON public.service_requests;
DROP POLICY IF EXISTS "Authenticated users can remove service requests" ON public.service_requests;
CREATE POLICY "Own account service requests" ON public.service_requests FOR ALL TO authenticated
USING ((partner_id IS NOT NULL AND partner_id = public.current_partner_id()) OR public.has_role(auth.uid(), 'admin'))
WITH CHECK ((partner_id IS NOT NULL AND partner_id = public.current_partner_id()) OR public.has_role(auth.uid(), 'admin'));

REVOKE ALL ON public.leads FROM anon;
REVOKE ALL ON public.engine_events FROM anon;
REVOKE ALL ON public.integrations FROM anon;
REVOKE ALL ON public.integration_credentials FROM anon;
REVOKE ALL ON public.engine_settings FROM anon;
REVOKE ALL ON public.content_items FROM anon;
REVOKE ALL ON public.partners FROM anon;
REVOKE ALL ON public.payment_schedules FROM anon;
REVOKE ALL ON public.service_requests FROM anon;
REVOKE ALL ON public.prospects FROM anon;
REVOKE ALL ON public.business_milestones FROM anon;
REVOKE ALL ON public.onboarding_tasks FROM anon;
REVOKE ALL ON public.engine_access FROM anon;
REVOKE ALL ON public.service_engagements FROM anon;
REVOKE ALL ON public.service_payments FROM anon;
REVOKE ALL ON public.partner_revenue FROM anon;

GRANT ALL ON public.leads TO service_role;
GRANT ALL ON public.engine_events TO service_role;
GRANT ALL ON public.integrations TO service_role;
GRANT ALL ON public.integration_credentials TO service_role;
GRANT ALL ON public.engine_settings TO service_role;