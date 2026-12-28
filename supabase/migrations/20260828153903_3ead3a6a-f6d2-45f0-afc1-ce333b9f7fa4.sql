ALTER TABLE public.storefronts
  ADD COLUMN IF NOT EXISTS card_style text NOT NULL DEFAULT 'holo',
  ADD COLUMN IF NOT EXISTS music_autoplay boolean NOT NULL DEFAULT true;

ALTER TABLE public.storefronts DROP CONSTRAINT IF EXISTS storefronts_card_style_check;
ALTER TABLE public.storefronts ADD CONSTRAINT storefronts_card_style_check
  CHECK (card_style IN ('holo','orbit','monolith','shard'));