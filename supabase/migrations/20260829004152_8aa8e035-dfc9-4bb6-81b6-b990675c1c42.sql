-- 1. Ownership columns -------------------------------------------------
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

-- 2. Per-account engine settings ---------------------------------------
UPDATE public.engine_settings SET id = 'f6bbcbd3-640f-4a3e-bb8e-4a9574d22f50' WHERE id = 'default';

-- 3. Tight access rules -------------------------------------------------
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

-- 4. No anonymous reads of business data --------------------------------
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