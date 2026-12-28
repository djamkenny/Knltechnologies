ALTER TABLE public.storefronts
  ADD COLUMN IF NOT EXISTS business_type text,
  ADD COLUMN IF NOT EXISTS font_style text NOT NULL DEFAULT 'modern';

ALTER TABLE public.storefronts
  ADD CONSTRAINT storefronts_business_type_length
    CHECK (business_type IS NULL OR char_length(business_type) <= 100),
  ADD CONSTRAINT storefronts_font_style_valid
    CHECK (font_style IN ('modern', 'editorial', 'rounded', 'mono'));