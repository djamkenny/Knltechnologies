ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS management_mode text NOT NULL DEFAULT 'knl_managed';

CREATE TABLE public.prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  company text,
  contact_name text,
  email text,
  phone text,
  sector text,
  country text,
  interest_plan text NOT NULL DEFAULT 'engine',
  source text NOT NULL DEFAULT 'manual',
  stage text NOT NULL DEFAULT 'new',
  owner text,
  next_action text,
  next_action_at date,
  notes text,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL
);

GRANT SELECT ON public.prospects TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospects TO authenticated;
GRANT ALL ON public.prospects TO service_role;
ALTER TABLE public.prospects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Prospects are readable by dashboard visitors" ON public.prospects FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add prospects" ON public.prospects FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update prospects" ON public.prospects FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove prospects" ON public.prospects FOR DELETE TO authenticated USING (true);
CREATE TRIGGER prospects_touch_updated_at BEFORE UPDATE ON public.prospects FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.onboarding_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  phase text NOT NULL DEFAULT 'setup',
  title text NOT NULL,
  detail text,
  status text NOT NULL DEFAULT 'pending',
  sort integer NOT NULL DEFAULT 0,
  due_date date,
  completed_at timestamptz
);

GRANT SELECT ON public.onboarding_tasks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.onboarding_tasks TO authenticated;
GRANT ALL ON public.onboarding_tasks TO service_role;
ALTER TABLE public.onboarding_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Onboarding tasks are readable by dashboard visitors" ON public.onboarding_tasks FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add onboarding tasks" ON public.onboarding_tasks FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update onboarding tasks" ON public.onboarding_tasks FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove onboarding tasks" ON public.onboarding_tasks FOR DELETE TO authenticated USING (true);
CREATE TRIGGER onboarding_tasks_touch_updated_at BEFORE UPDATE ON public.onboarding_tasks FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.business_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  category text NOT NULL DEFAULT 'legal',
  title text NOT NULL,
  detail text,
  status text NOT NULL DEFAULT 'pending',
  cost numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  provider text,
  due_date date,
  completed_at timestamptz,
  sort integer NOT NULL DEFAULT 0
);

GRANT SELECT ON public.business_milestones TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_milestones TO authenticated;
GRANT ALL ON public.business_milestones TO service_role;
ALTER TABLE public.business_milestones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Business milestones are readable by dashboard visitors" ON public.business_milestones FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add business milestones" ON public.business_milestones FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update business milestones" ON public.business_milestones FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove business milestones" ON public.business_milestones FOR DELETE TO authenticated USING (true);
CREATE TRIGGER business_milestones_touch_updated_at BEFORE UPDATE ON public.business_milestones FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.partners (name, slug, contact_name, contact_email, sector, currency, plan, plan_price, strike_baseline, audit_months, equity_rate, deployment_cost, monthly_infra_cost, status, management_mode, notes)
VALUES ('KnL Technologies', 'knl-technologies', 'KnL Operations', 'ops@knltechnologies.com', 'Technology / Automation', 'GHS', 'enterprise', 0, 0, 24, 0, 150, 45, 'active', 'knl_managed', 'Customer zero. KnL runs the engine on itself before selling it.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.onboarding_tasks (partner_id, phase, title, detail, status, sort)
SELECT p.id, v.phase, v.title, v.detail, v.status, v.sort
FROM public.partners p,
(VALUES
  ('audit', 'Collect 24 months of revenue records', 'Payment processor and bank statements for the audit window.', 'done', 10),
  ('audit', 'Lock the Strike Baseline', 'Baseline is permanent once locked — never adjusted downward.', 'in_progress', 20),
  ('setup', 'Connect lead sources', 'Landing pages, Meta Ads, embedded forms into engine intake.', 'done', 30),
  ('setup', 'Map CRM destination per tier', 'Tier 1/2/3 routing into the partner CRM.', 'in_progress', 40),
  ('setup', 'Configure messaging rules', 'Booking link for Tier 1, nurture for Tier 2, acknowledgement for Tier 3.', 'pending', 50),
  ('launch', 'Run live scoring test', 'Send a real enquiry end to end and confirm delivery.', 'pending', 60),
  ('launch', 'Handover or managed-service decision', 'Partner manages the engine, or KnL manages it for them.', 'pending', 70)
) AS v(phase, title, detail, status, sort)
WHERE p.slug = 'knl-technologies';

INSERT INTO public.business_milestones (category, title, detail, status, cost, currency, provider, sort) VALUES
  ('legal', 'Register business name with RGD', 'Registrar General''s Department — sole proprietor or limited liability.', 'in_progress', 300, 'GHS', 'Registrar General''s Department', 10),
  ('legal', 'Obtain TIN and register for tax', 'Ghana Revenue Authority TIN plus filing schedule.', 'pending', 0, 'GHS', 'Ghana Revenue Authority', 20),
  ('legal', 'Draft partnership & service agreements', 'Strike Baseline Protocol contract template, NDA, engagement letter.', 'pending', 1200, 'GHS', 'Legal counsel', 30),
  ('finance', 'Open business bank account', 'Corporate account plus mobile money merchant wallet.', 'pending', 0, 'GHS', 'Bank', 40),
  ('finance', 'Set up payment processing', 'Paystack or Flutterwave for subscriptions and settlements.', 'pending', 0, 'GHS', 'Paystack', 50),
  ('brand', 'Finalise brand identity', 'Logo, colour system, typography, one-page brand guide.', 'in_progress', 0, 'GHS', 'In-house', 60),
  ('digital', 'Register domain', 'knltechnologies.com plus DNS configuration.', 'done', 180, 'GHS', 'Registrar', 70),
  ('digital', 'Business email on the domain', 'ops@, sales@ and support@ mailboxes with SPF/DKIM.', 'in_progress', 420, 'GHS', 'Google Workspace', 80),
  ('digital', 'Publish the business landing page', 'Public site with the offer, plans and a lead capture form.', 'in_progress', 0, 'GHS', 'In-house', 90),
  ('content', 'Build the 30-day content calendar', 'Case studies, protocol explainers, short-form video.', 'pending', 0, 'GHS', 'In-house', 100),
  ('content', 'Publish two proof case studies', 'Documented before/after revenue delta from live deployments.', 'pending', 0, 'GHS', 'In-house', 110),
  ('ops', 'Free consultation booking flow', 'Calendar link on the landing page feeding the prospect pipeline.', 'pending', 0, 'GHS', 'Cal.com', 120),
  ('ops', 'Deploy the engine on KnL itself', 'Customer zero — run our own leads through the pipeline.', 'in_progress', 150, 'GHS', 'In-house', 130);

CREATE TABLE public.service_engagements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid REFERENCES public.prospects(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  contact_name text,
  contact_email text,
  service text NOT NULL DEFAULT 'custom',
  billing_model text NOT NULL DEFAULT 'one_time',
  currency text NOT NULL DEFAULT 'GHS',
  contract_value numeric NOT NULL DEFAULT 0,
  recurring_amount numeric NOT NULL DEFAULT 0,
  start_date date,
  end_date date,
  status text NOT NULL DEFAULT 'proposed',
  owner text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.service_engagements TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_engagements TO authenticated;
GRANT ALL ON public.service_engagements TO service_role;

ALTER TABLE public.service_engagements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service engagements are readable by dashboard visitors"
  ON public.service_engagements FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add service engagements"
  ON public.service_engagements FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update service engagements"
  ON public.service_engagements FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove service engagements"
  ON public.service_engagements FOR DELETE TO authenticated USING (true);

CREATE TRIGGER service_engagements_touch_updated_at
  BEFORE UPDATE ON public.service_engagements
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.service_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  engagement_id uuid NOT NULL REFERENCES public.service_engagements(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Invoice',
  amount numeric NOT NULL DEFAULT 0,
  due_date date,
  paid boolean NOT NULL DEFAULT false,
  paid_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.service_payments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_payments TO authenticated;
GRANT ALL ON public.service_payments TO service_role;

ALTER TABLE public.service_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service payments are readable by dashboard visitors"
  ON public.service_payments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add service payments"
  ON public.service_payments FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update service payments"
  ON public.service_payments FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove service payments"
  ON public.service_payments FOR DELETE TO authenticated USING (true);

CREATE TRIGGER service_payments_touch_updated_at
  BEFORE UPDATE ON public.service_payments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.prospects
  ADD COLUMN IF NOT EXISTS business_line text NOT NULL DEFAULT 'partner';