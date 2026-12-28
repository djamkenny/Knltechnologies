CREATE TABLE public.home_style_automation_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  enabled boolean NOT NULL DEFAULT false,
  frequency_hours numeric NOT NULL DEFAULT 24,
  platform text NOT NULL DEFAULT 'instagram',
  style text NOT NULL DEFAULT 'promotional',
  generate_flyer boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  cycle integer NOT NULL DEFAULT 1,
  last_run_at timestamptz,
  last_status text,
  last_error text,
  paused_reason text,
  runs integer NOT NULL DEFAULT 0,
  lease_token uuid,
  lease_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.home_style_automation_settings TO authenticated;
GRANT ALL ON public.home_style_automation_settings TO service_role;
ALTER TABLE public.home_style_automation_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Home Style automation admin access" ON public.home_style_automation_settings
  FOR ALL TO authenticated
  USING (public.is_supermarket_manager())
  WITH CHECK (public.is_supermarket_manager());
CREATE TRIGGER home_style_automation_settings_touch
  BEFORE UPDATE ON public.home_style_automation_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.home_style_automation_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.supermarket_products(id) ON DELETE CASCADE,
  product_revision timestamptz NOT NULL,
  cycle integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'processing', 'review', 'skipped', 'failed')),
  content_id uuid REFERENCES public.content_items(id) ON DELETE SET NULL,
  attempt_count integer NOT NULL DEFAULT 0,
  last_error text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, product_revision, cycle)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.home_style_automation_queue TO authenticated;
GRANT ALL ON public.home_style_automation_queue TO service_role;
ALTER TABLE public.home_style_automation_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Home Style queue admin access" ON public.home_style_automation_queue
  FOR ALL TO authenticated
  USING (public.is_supermarket_manager())
  WITH CHECK (public.is_supermarket_manager());
CREATE INDEX home_style_automation_queue_work_idx
  ON public.home_style_automation_queue(status, cycle, created_at);
CREATE TRIGGER home_style_automation_queue_touch
  BEFORE UPDATE ON public.home_style_automation_queue
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.claim_home_style_automation(_lease_token uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  claimed integer;
BEGIN
  INSERT INTO public.home_style_automation_settings (id)
  VALUES (true)
  ON CONFLICT (id) DO NOTHING;

  UPDATE public.home_style_automation_settings
  SET lease_token = _lease_token,
      lease_expires_at = now() + interval '10 minutes'
  WHERE id = true
    AND (lease_expires_at IS NULL OR lease_expires_at < now());
  GET DIAGNOSTICS claimed = ROW_COUNT;
  RETURN claimed = 1;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_home_style_automation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_home_style_automation(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.release_home_style_automation(_lease_token uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.home_style_automation_settings
  SET lease_token = NULL, lease_expires_at = NULL
  WHERE id = true AND lease_token = _lease_token
$$;
REVOKE ALL ON FUNCTION public.release_home_style_automation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_home_style_automation(uuid) TO service_role;

INSERT INTO public.home_style_automation_settings (id)
VALUES (true)
ON CONFLICT (id) DO NOTHING;