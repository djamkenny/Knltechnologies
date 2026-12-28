CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE public.partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  contact_name text,
  contact_email text,
  sector text,
  currency text NOT NULL DEFAULT 'GHS',
  plan text NOT NULL DEFAULT 'engine',
  plan_price numeric(14,2) NOT NULL DEFAULT 0,
  strike_baseline numeric(14,2) NOT NULL DEFAULT 0,
  baseline_locked_at date,
  audit_months integer NOT NULL DEFAULT 24,
  equity_rate numeric(6,4) NOT NULL DEFAULT 0.07,
  deployment_cost numeric(14,2) NOT NULL DEFAULT 150,
  monthly_infra_cost numeric(14,2) NOT NULL DEFAULT 45,
  status text NOT NULL DEFAULT 'active',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.partners TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partners TO authenticated;
GRANT ALL ON public.partners TO service_role;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Partners are readable by dashboard visitors" ON public.partners FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add partners" ON public.partners FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update partners" ON public.partners FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated users can remove partners" ON public.partners FOR DELETE TO authenticated USING (true);
CREATE TRIGGER partners_touch_updated_at BEFORE UPDATE ON public.partners FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.partner_revenue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  period date NOT NULL,
  revenue numeric(14,2) NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT 'processor',
  settled boolean NOT NULL DEFAULT false,
  settled_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (partner_id, period)
);

GRANT SELECT ON public.partner_revenue TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partner_revenue TO authenticated;
GRANT ALL ON public.partner_revenue TO service_role;
ALTER TABLE public.partner_revenue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Partner revenue is readable by dashboard visitors" ON public.partner_revenue FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add partner revenue" ON public.partner_revenue FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update partner revenue" ON public.partner_revenue FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated users can remove partner revenue" ON public.partner_revenue FOR DELETE TO authenticated USING (true);
CREATE TRIGGER partner_revenue_touch_updated_at BEFORE UPDATE ON public.partner_revenue FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.partners (name, slug, contact_name, contact_email, sector, currency, plan, plan_price, strike_baseline, baseline_locked_at, status, notes) VALUES
('Property Investor Africa', 'property-investor-africa', 'Kwame Boateng', 'kwame@pia.africa', 'Real estate', 'USD', 'enterprise', 15000, 47500, '2026-01-05', 'active', 'Reference deployment. Performance agreement active.'),
('Accra Dental Collective', 'accra-dental-collective', 'Dr. Ama Owusu', 'ama@accradental.gh', 'Healthcare', 'GHS', 'engine', 1000, 182000, '2026-02-02', 'active', 'Ads + nurture engine live since February.'),
('Volta Hospitality Group', 'volta-hospitality-group', 'Selorm Agbeko', 'selorm@voltahg.com', 'Hospitality', 'GHS', 'ignite', 500, 96000, '2026-04-06', 'active', 'Ignite tier, single landing funnel.');

INSERT INTO public.partner_revenue (partner_id, period, revenue, source, settled, settled_at)
SELECT p.id, v.period::date, v.revenue, 'processor', v.settled, CASE WHEN v.settled THEN (v.period::date + INTERVAL '35 days') ELSE NULL END
FROM public.partners p
JOIN (VALUES
  ('property-investor-africa','2026-01-01',47100,true),
  ('property-investor-africa','2026-02-01',48250,true),
  ('property-investor-africa','2026-03-01',49900,true),
  ('property-investor-africa','2026-04-01',47300,true),
  ('property-investor-africa','2026-05-01',52400,true),
  ('property-investor-africa','2026-06-01',55800,true),
  ('property-investor-africa','2026-07-01',58100,true),
  ('property-investor-africa','2026-08-01',61250,false),
  ('accra-dental-collective','2026-02-01',179400,true),
  ('accra-dental-collective','2026-03-01',185600,true),
  ('accra-dental-collective','2026-04-01',191200,true),
  ('accra-dental-collective','2026-05-01',188500,true),
  ('accra-dental-collective','2026-06-01',204300,true),
  ('accra-dental-collective','2026-07-01',216800,true),
  ('accra-dental-collective','2026-08-01',229400,false),
  ('volta-hospitality-group','2026-04-01',94500,true),
  ('volta-hospitality-group','2026-05-01',97200,true),
  ('volta-hospitality-group','2026-06-01',95100,true),
  ('volta-hospitality-group','2026-07-01',103600,true),
  ('volta-hospitality-group','2026-08-01',111900,false)
) AS v(slug, period, revenue, settled) ON v.slug = p.slug;