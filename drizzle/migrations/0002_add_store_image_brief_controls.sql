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