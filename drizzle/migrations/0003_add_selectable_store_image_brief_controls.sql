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