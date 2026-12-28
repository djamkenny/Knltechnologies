CREATE TABLE public.user_social_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  provider text NOT NULL,
  profile_name text NOT NULL DEFAULT '',
  platform_account_id text NOT NULL DEFAULT '',
  access_token text NOT NULL DEFAULT '',
  refresh_token text,
  expires_at timestamptz,
  status text NOT NULL DEFAULT 'connected',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider, platform_account_id)
);

GRANT ALL ON public.user_social_credentials TO service_role;

ALTER TABLE public.user_social_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "No direct client access to social credentials"
ON public.user_social_credentials
FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);

CREATE TRIGGER user_social_credentials_touch_updated_at
BEFORE UPDATE ON public.user_social_credentials
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();