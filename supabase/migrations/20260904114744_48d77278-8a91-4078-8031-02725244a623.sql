
-- business_milestones
DROP POLICY IF EXISTS "Authenticated users can add business milestones" ON public.business_milestones;
DROP POLICY IF EXISTS "Authenticated users can remove business milestones" ON public.business_milestones;
DROP POLICY IF EXISTS "Authenticated users can update business milestones" ON public.business_milestones;
DROP POLICY IF EXISTS "Business milestones are readable by dashboard visitors" ON public.business_milestones;
CREATE POLICY "Admins can manage business milestones" ON public.business_milestones
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- prospects
DROP POLICY IF EXISTS "Authenticated users can add prospects" ON public.prospects;
DROP POLICY IF EXISTS "Authenticated users can remove prospects" ON public.prospects;
DROP POLICY IF EXISTS "Authenticated users can update prospects" ON public.prospects;
DROP POLICY IF EXISTS "Prospects are readable by dashboard visitors" ON public.prospects;
CREATE POLICY "Admins can manage prospects" ON public.prospects
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- onboarding_tasks
DROP POLICY IF EXISTS "Authenticated users can add onboarding tasks" ON public.onboarding_tasks;
DROP POLICY IF EXISTS "Authenticated users can remove onboarding tasks" ON public.onboarding_tasks;
DROP POLICY IF EXISTS "Authenticated users can update onboarding tasks" ON public.onboarding_tasks;
DROP POLICY IF EXISTS "Onboarding tasks are readable by dashboard visitors" ON public.onboarding_tasks;
CREATE POLICY "Admins can manage onboarding tasks" ON public.onboarding_tasks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- partner_revenue
DROP POLICY IF EXISTS "Authenticated users can add partner revenue" ON public.partner_revenue;
DROP POLICY IF EXISTS "Authenticated users can remove partner revenue" ON public.partner_revenue;
DROP POLICY IF EXISTS "Authenticated users can update partner revenue" ON public.partner_revenue;
DROP POLICY IF EXISTS "Partner revenue is readable by dashboard visitors" ON public.partner_revenue;
CREATE POLICY "Admins can manage partner revenue" ON public.partner_revenue
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- service_engagements
DROP POLICY IF EXISTS "Authenticated users can add service engagements" ON public.service_engagements;
DROP POLICY IF EXISTS "Authenticated users can remove service engagements" ON public.service_engagements;
DROP POLICY IF EXISTS "Authenticated users can update service engagements" ON public.service_engagements;
DROP POLICY IF EXISTS "Service engagements are readable by dashboard visitors" ON public.service_engagements;
CREATE POLICY "Admins can manage service engagements" ON public.service_engagements
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- service_payments
DROP POLICY IF EXISTS "Authenticated users can add service payments" ON public.service_payments;
DROP POLICY IF EXISTS "Authenticated users can remove service payments" ON public.service_payments;
DROP POLICY IF EXISTS "Authenticated users can update service payments" ON public.service_payments;
DROP POLICY IF EXISTS "Service payments are readable by dashboard visitors" ON public.service_payments;
CREATE POLICY "Admins can manage service payments" ON public.service_payments
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- engine_access
DROP POLICY IF EXISTS "Authenticated users can add engine access" ON public.engine_access;
DROP POLICY IF EXISTS "Authenticated users can read engine access" ON public.engine_access;
DROP POLICY IF EXISTS "Authenticated users can remove engine access" ON public.engine_access;
DROP POLICY IF EXISTS "Authenticated users can update engine access" ON public.engine_access;
CREATE POLICY "Admins can manage engine access" ON public.engine_access
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- revoke direct table grants from anon for the previously public-readable tables
REVOKE SELECT ON public.business_milestones FROM anon;
REVOKE SELECT ON public.prospects FROM anon;
REVOKE SELECT ON public.onboarding_tasks FROM anon;
REVOKE SELECT ON public.partner_revenue FROM anon;
REVOKE SELECT ON public.service_engagements FROM anon;
REVOKE SELECT ON public.service_payments FROM anon;
