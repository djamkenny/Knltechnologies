CREATE TABLE public.content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  title text NOT NULL,
  channel text NOT NULL DEFAULT 'blog',
  format text NOT NULL DEFAULT 'post',
  topic text,
  brief text,
  body text,
  status text NOT NULL DEFAULT 'idea',
  owner text,
  scheduled_for date,
  published_at timestamptz,
  tags text[] NOT NULL DEFAULT '{}'
);
GRANT SELECT ON public.content_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_items TO authenticated;
GRANT ALL ON public.content_items TO service_role;
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Content is readable by dashboard visitors" ON public.content_items FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add content" ON public.content_items FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update content" ON public.content_items FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove content" ON public.content_items FOR DELETE TO authenticated USING (true);
CREATE TRIGGER content_items_touch_updated_at BEFORE UPDATE ON public.content_items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.payment_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Scheduled payment',
  kind text NOT NULL DEFAULT 'equity_settlement',
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  due_date date,
  cadence text NOT NULL DEFAULT 'one_time',
  method text,
  status text NOT NULL DEFAULT 'scheduled',
  paid_at timestamptz,
  notes text
);
GRANT SELECT ON public.payment_schedules TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_schedules TO authenticated;
GRANT ALL ON public.payment_schedules TO service_role;
ALTER TABLE public.payment_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Payment schedules are readable by dashboard visitors" ON public.payment_schedules FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add payment schedules" ON public.payment_schedules FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update payment schedules" ON public.payment_schedules FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove payment schedules" ON public.payment_schedules FOR DELETE TO authenticated USING (true);
CREATE TRIGGER payment_schedules_touch_updated_at BEFORE UPDATE ON public.payment_schedules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  requester_email text,
  requester_name text,
  service text NOT NULL DEFAULT 'website',
  title text NOT NULL,
  details text,
  budget numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  urgency text NOT NULL DEFAULT 'normal',
  status text NOT NULL DEFAULT 'requested',
  engagement_id uuid REFERENCES public.service_engagements(id) ON DELETE SET NULL,
  notes text
);
GRANT SELECT ON public.service_requests TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_requests TO authenticated;
GRANT ALL ON public.service_requests TO service_role;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service requests are readable by dashboard visitors" ON public.service_requests FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add service requests" ON public.service_requests FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update service requests" ON public.service_requests FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove service requests" ON public.service_requests FOR DELETE TO authenticated USING (true);
CREATE TRIGGER service_requests_touch_updated_at BEFORE UPDATE ON public.service_requests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();