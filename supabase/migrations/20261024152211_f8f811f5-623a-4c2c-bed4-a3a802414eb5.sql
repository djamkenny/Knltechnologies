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