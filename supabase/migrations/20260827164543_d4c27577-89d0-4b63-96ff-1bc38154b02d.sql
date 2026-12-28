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
