CREATE TABLE public.meta_platform_settings (
  id text NOT NULL PRIMARY KEY DEFAULT 'default',
  app_id text NOT NULL DEFAULT '',
  app_secret text NOT NULL DEFAULT '',
  long_lived_token text NOT NULL DEFAULT '',
  facebook_page_id text NOT NULL DEFAULT '',
  instagram_user_id text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.meta_platform_settings TO service_role;

ALTER TABLE public.meta_platform_settings ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER meta_platform_settings_touch_updated_at
BEFORE UPDATE ON public.meta_platform_settings
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();