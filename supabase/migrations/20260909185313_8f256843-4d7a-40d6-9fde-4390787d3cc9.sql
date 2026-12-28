ALTER TABLE public.storefronts
  ADD COLUMN IF NOT EXISTS brand_color text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS light_mode boolean NOT NULL DEFAULT false;