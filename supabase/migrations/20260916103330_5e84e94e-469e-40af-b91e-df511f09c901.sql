CREATE TABLE public.affiliate_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.affiliate_programs(id) ON DELETE SET NULL,
  link_id uuid REFERENCES public.affiliate_links(id) ON DELETE SET NULL,
  channel_id uuid REFERENCES public.social_channels(id) ON DELETE CASCADE,
  content_id uuid REFERENCES public.content_items(id) ON DELETE SET NULL,
  platform text NOT NULL DEFAULT '',
  account_ref text NOT NULL DEFAULT '',
  format text NOT NULL DEFAULT 'comparison',
  body text NOT NULL DEFAULT '',
  tracking_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'review',
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  posted_at timestamptz,
  external_url text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_queue TO authenticated;
GRANT ALL ON public.affiliate_queue TO service_role;
ALTER TABLE public.affiliate_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "queue admin" ON public.affiliate_queue FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "queue own partner" ON public.affiliate_queue FOR SELECT TO authenticated
  USING (partner_id IS NOT NULL AND partner_id = public.current_partner_id());
CREATE INDEX affiliate_queue_due_idx ON public.affiliate_queue(status, scheduled_at);

CREATE TABLE public.affiliate_engine (
  partner_id uuid PRIMARY KEY REFERENCES public.partners(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  auto_publish boolean NOT NULL DEFAULT false,
  posts_per_run integer NOT NULL DEFAULT 3,
  frequency_hours numeric NOT NULL DEFAULT 6,
  media_mode text NOT NULL DEFAULT 'image',
  programs jsonb NOT NULL DEFAULT '[]'::jsonb,
  channels jsonb NOT NULL DEFAULT '[]'::jsonb,
  formats jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text NOT NULL DEFAULT '',
  last_run_at timestamptz,
  last_status text,
  last_error text,
  runs integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_engine TO authenticated;
GRANT ALL ON public.affiliate_engine TO service_role;
ALTER TABLE public.affiliate_engine ENABLE ROW LEVEL SECURITY;
CREATE POLICY "engine admin" ON public.affiliate_engine FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "engine own partner" ON public.affiliate_engine FOR SELECT TO authenticated
  USING (partner_id IS NOT NULL AND partner_id = public.current_partner_id());

CREATE TRIGGER affiliate_queue_touch BEFORE UPDATE ON public.affiliate_queue
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER affiliate_engine_touch BEFORE UPDATE ON public.affiliate_engine
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();