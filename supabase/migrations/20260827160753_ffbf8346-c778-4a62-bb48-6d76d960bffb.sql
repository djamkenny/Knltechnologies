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
