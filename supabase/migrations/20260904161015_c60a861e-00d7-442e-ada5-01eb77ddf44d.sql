CREATE TABLE public.account_activations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  verified_at timestamptz NOT NULL,
  notified_at timestamptz,
  notification_status text NOT NULL DEFAULT 'pending' CHECK (notification_status IN ('pending', 'sent', 'suppressed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.account_activations TO service_role;

ALTER TABLE public.account_activations ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER account_activations_touch_updated_at
BEFORE UPDATE ON public.account_activations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();