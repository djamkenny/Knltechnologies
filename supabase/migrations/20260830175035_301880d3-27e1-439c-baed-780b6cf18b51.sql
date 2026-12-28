CREATE TABLE public.social_oauth_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL UNIQUE,
  platform text NOT NULL,
  partner_id uuid NOT NULL,
  user_id uuid NOT NULL,
  code_verifier text,
  redirect_uri text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '15 minutes',
  consumed_at timestamptz
);
GRANT ALL ON public.social_oauth_states TO service_role;
ALTER TABLE public.social_oauth_states ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.social_channels
  ADD COLUMN IF NOT EXISTS connected_via text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS token_expires_at timestamptz;