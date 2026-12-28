ALTER TABLE public.seller_applications ALTER COLUMN user_id DROP NOT NULL;

DROP POLICY IF EXISTS "Anyone reads active combos" ON public.combos;
CREATE POLICY "Anyone reads active combos" ON public.combos
  FOR SELECT TO anon USING (active);
CREATE POLICY "Signed in reads combos" ON public.combos
  FOR SELECT TO authenticated USING (active OR public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.creative_direction (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  direction jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.creative_direction TO authenticated;
GRANT ALL ON public.creative_direction TO service_role;
ALTER TABLE public.creative_direction ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage creative direction" ON public.creative_direction
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER creative_direction_touch BEFORE UPDATE ON public.creative_direction
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Anyone can record a contact click" ON public.contact_clicks;
CREATE POLICY "Anyone can record a contact click" ON public.contact_clicks
FOR INSERT TO anon, authenticated
WITH CHECK (store_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.creative_direction TO authenticated;
GRANT ALL ON public.creative_direction TO service_role;

CREATE TABLE public.ai_business_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  mode text NOT NULL DEFAULT 'lovable',
  text_provider text NOT NULL DEFAULT 'openai',
  text_model text NOT NULL DEFAULT '',
  image_provider text NOT NULL DEFAULT 'none',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.ai_business_settings TO service_role;
ALTER TABLE public.ai_business_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.ai_business_settings (id) VALUES (1);

CREATE TABLE public.ai_business_keys (
  provider text PRIMARY KEY,
  ciphertext text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.ai_business_keys TO service_role;
ALTER TABLE public.ai_business_keys ENABLE ROW LEVEL SECURITY;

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

ALTER TABLE public.store_automation ADD COLUMN IF NOT EXISTS auto_post boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS post_channel_ids uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE public.store_automation_outputs ADD COLUMN IF NOT EXISTS post_result text;

ALTER TABLE public.store_automation
  ADD COLUMN image_scene text NOT NULL DEFAULT '',
  ADD COLUMN image_people text NOT NULL DEFAULT 'product_only',
  ADD COLUMN image_headline text NOT NULL DEFAULT '',
  ADD COLUMN image_offer text NOT NULL DEFAULT '',
  ADD COLUMN image_cta text NOT NULL DEFAULT '',
  ADD COLUMN image_custom_prompt text NOT NULL DEFAULT '';

COMMENT ON COLUMN public.store_automation.image_scene IS 'Store-selected scene, setting, background, props and atmosphere for generated product images.';
COMMENT ON COLUMN public.store_automation.image_people IS 'Store-selected people treatment for generated images, such as product_only, model_using, staff, or custom.';
COMMENT ON COLUMN public.store_automation.image_headline IS 'Exact optional headline rendered in generated product images.';
COMMENT ON COLUMN public.store_automation.image_offer IS 'Exact optional offer or pricing text rendered in generated product images.';
COMMENT ON COLUMN public.store_automation.image_cta IS 'Exact optional call-to-action rendered in generated product images.';
COMMENT ON COLUMN public.store_automation.image_custom_prompt IS 'Additional store-authored image-generation instruction, subordinate to factual product fidelity.';

ALTER TABLE public.store_automation
  ADD COLUMN image_brief_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN image_scene_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN image_people_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN image_headline_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN image_offer_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN image_cta_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN image_custom_prompt_enabled boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.store_automation.image_brief_enabled IS 'Controls whether the store custom image brief is applied; false restores the shared premium product-image direction.';
COMMENT ON COLUMN public.store_automation.image_scene_enabled IS 'Controls whether the saved custom scene is included in image generation.';
COMMENT ON COLUMN public.store_automation.image_people_enabled IS 'Controls whether the saved people treatment is included in image generation.';
COMMENT ON COLUMN public.store_automation.image_headline_enabled IS 'Controls whether the saved exact headline is included in image generation.';
COMMENT ON COLUMN public.store_automation.image_offer_enabled IS 'Controls whether the saved exact offer or price is included in image generation.';
COMMENT ON COLUMN public.store_automation.image_cta_enabled IS 'Controls whether the saved exact call to action is included in image generation.';
COMMENT ON COLUMN public.store_automation.image_custom_prompt_enabled IS 'Controls whether the saved custom prompt is included in image generation.';

ALTER TABLE public.supermarket_orders ADD COLUMN IF NOT EXISTS rider_name text, ADD COLUMN IF NOT EXISTS rider_phone text, ADD COLUMN IF NOT EXISTS delivery_photo_url text;

CREATE TABLE public.studio_members (
  user_id uuid PRIMARY KEY,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'invited',
  invited_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.studio_members TO authenticated;
GRANT ALL ON public.studio_members TO service_role;
ALTER TABLE public.studio_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own row, admins all" ON public.studio_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.has_studio_access(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin')
    OR EXISTS (SELECT 1 FROM public.studio_members WHERE user_id = _user_id AND status IN ('invited','active'))
$$;

CREATE TABLE public.studio_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  title text NOT NULL DEFAULT 'Untitled production',
  target_minutes integer NOT NULL DEFAULT 1,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX studio_projects_owner_idx ON public.studio_projects(owner_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_projects TO authenticated;
GRANT ALL ON public.studio_projects TO service_role;
ALTER TABLE public.studio_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage studio projects" ON public.studio_projects FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.has_studio_access(auth.uid()))
  WITH CHECK (owner_id = auth.uid() AND public.has_studio_access(auth.uid()));
CREATE POLICY "Admins read studio projects" ON public.studio_projects FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.studio_provider_keys (
  owner_id uuid NOT NULL,
  provider text NOT NULL,
  ciphertext text NOT NULL,
  last4 text NOT NULL,
  verified_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, provider)
);
GRANT ALL ON public.studio_provider_keys TO service_role;
ALTER TABLE public.studio_provider_keys ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.studio_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  kind text NOT NULL,
  provider text NOT NULL,
  status text NOT NULL,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX studio_usage_owner_idx ON public.studio_usage(owner_id, created_at DESC);
GRANT SELECT ON public.studio_usage TO authenticated;
GRANT ALL ON public.studio_usage TO service_role;
ALTER TABLE public.studio_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usage readable by owner or admin" ON public.studio_usage FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER studio_projects_touch BEFORE UPDATE ON public.studio_projects FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER studio_members_touch BEFORE UPDATE ON public.studio_members FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();