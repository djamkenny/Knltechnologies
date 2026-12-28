CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL DEFAULT 'web',
  company text,
  contact_name text,
  email text,
  phone text,
  source text,
  status text NOT NULL DEFAULT 'new',
  tier integer NOT NULL DEFAULT 3,
  score numeric NOT NULL DEFAULT 0,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  reasoning jsonb NOT NULL DEFAULT '{}'::jsonb,
  routed_to text,
  delivered_at timestamptz,
  listing_id uuid,
  store_id uuid,
  owner_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.leads TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leads TO authenticated;
GRANT ALL ON public.leads TO service_role;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Leads are readable by dashboard visitors" ON public.leads FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add leads" ON public.leads FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update leads" ON public.leads FOR UPDATE TO authenticated USING (true);
CREATE TRIGGER leads_touch_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.engine_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  stage text NOT NULL DEFAULT 'intake',
  level text NOT NULL DEFAULT 'info',
  message text NOT NULL DEFAULT '',
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.engine_events TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.engine_events TO authenticated;
GRANT ALL ON public.engine_events TO service_role;
ALTER TABLE public.engine_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Engine events are readable by dashboard visitors" ON public.engine_events FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add engine events" ON public.engine_events FOR INSERT TO authenticated WITH CHECK (true);

CREATE TABLE public.engine_settings (
  id text PRIMARY KEY DEFAULT 'default',
  thresholds jsonb NOT NULL DEFAULT '{}'::jsonb,
  routing jsonb NOT NULL DEFAULT '{}'::jsonb,
  messaging jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.engine_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.engine_settings TO authenticated;
GRANT ALL ON public.engine_settings TO service_role;
ALTER TABLE public.engine_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Engine settings are readable by dashboard visitors" ON public.engine_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can create engine settings" ON public.engine_settings FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update engine settings" ON public.engine_settings FOR UPDATE TO authenticated USING (true);
CREATE TRIGGER engine_settings_touch_updated_at BEFORE UPDATE ON public.engine_settings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.engine_settings (id, thresholds, routing, messaging) VALUES
('default', '{"tier1": 80, "tier2": 50}'::jsonb, '{}'::jsonb, '{}'::jsonb);

CREATE TABLE public.integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  provider text NOT NULL,
  label text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'disconnected',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.integrations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.integrations TO authenticated;
GRANT ALL ON public.integrations TO service_role;
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Integrations are readable by dashboard visitors" ON public.integrations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add integrations" ON public.integrations FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update integrations" ON public.integrations FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated users can remove integrations" ON public.integrations FOR DELETE TO authenticated USING (true);
CREATE TRIGGER integrations_touch_updated_at BEFORE UPDATE ON public.integrations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.integration_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  provider text NOT NULL,
  credentials jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.integration_credentials TO authenticated;
GRANT ALL ON public.integration_credentials TO service_role;
ALTER TABLE public.integration_credentials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can manage integration credentials" ON public.integration_credentials FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER integration_credentials_touch_updated_at BEFORE UPDATE ON public.integration_credentials FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();