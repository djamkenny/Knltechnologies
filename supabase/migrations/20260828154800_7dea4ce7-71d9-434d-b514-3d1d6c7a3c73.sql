ALTER TABLE public.storefronts DROP CONSTRAINT IF EXISTS storefronts_card_style_check;
ALTER TABLE public.storefronts ADD CONSTRAINT storefronts_card_style_check
  CHECK (card_style IN ('holo','orbit','monolith','shard','prism','circuit','veil','terminal'));