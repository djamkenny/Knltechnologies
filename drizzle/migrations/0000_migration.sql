CREATE TABLE public.store_automation (
  storefront_id uuid PRIMARY KEY REFERENCES public.storefronts(id) ON DELETE CASCADE,
  text_enabled boolean NOT NULL DEFAULT false,
  image_enabled boolean NOT NULL DEFAULT false,
  video_enabled boolean NOT NULL DEFAULT false,
  text_limit integer NOT NULL DEFAULT 30,
  image_limit integer NOT NULL DEFAULT 10,
  video_limit integer NOT NULL DEFAULT 0,
  text_hours integer NOT NULL DEFAULT 24,
  image_hours integer NOT NULL DEFAULT 48,
  video_hours integer NOT NULL DEFAULT 168,
  text_cap integer NOT NULL DEFAULT 60,
  image_cap integer NOT NULL DEFAULT 20,
  video_cap integer NOT NULL DEFAULT 0,
  admin_paused boolean NOT NULL DEFAULT false,
  period text NOT NULL DEFAULT to_char(now(), 'YYYY-MM'),
  text_used integer NOT NULL DEFAULT 0,
  image_used integer NOT NULL DEFAULT 0,
  video_used integer NOT NULL DEFAULT 0,
  last_text_at timestamptz,
  last_image_at timestamptz,
  last_video_at timestamptz,
  cursor integer NOT NULL DEFAULT 0,
  style text NOT NULL DEFAULT '',
  colors text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  ref_start text NOT NULL DEFAULT '',
  ref_middle text NOT NULL DEFAULT '',
  ref_end text NOT NULL DEFAULT '',
  last_status text,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.store_automation TO authenticated;
GRANT ALL ON public.store_automation TO service_role;
ALTER TABLE public.store_automation ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins read store automation" ON public.store_automation FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = storefront_id AND s.user_id = auth.uid()));
CREATE TRIGGER store_automation_touch BEFORE UPDATE ON public.store_automation FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.store_automation_outputs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storefront_id uuid NOT NULL REFERENCES public.storefronts(id) ON DELETE CASCADE,
  kind text NOT NULL,
  listing_id uuid,
  listing_title text NOT NULL DEFAULT '',
  body text,
  media_url text,
  job_id text,
  status text NOT NULL DEFAULT 'ready',
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX store_automation_outputs_store_idx ON public.store_automation_outputs(storefront_id, created_at DESC);
GRANT SELECT ON public.store_automation_outputs TO authenticated;
GRANT ALL ON public.store_automation_outputs TO service_role;
ALTER TABLE public.store_automation_outputs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins read store automation outputs" ON public.store_automation_outputs FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = storefront_id AND s.user_id = auth.uid()));