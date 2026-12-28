
ALTER TABLE public.partners
  ADD COLUMN IF NOT EXISTS is_internal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS goals text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS priorities text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS team_size text,
  ADD COLUMN IF NOT EXISTS monthly_leads text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS onboarding_stage text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS onboarded_at timestamptz;

UPDATE public.partners SET is_internal = true, onboarding_stage = 'complete', onboarded_at = now()
WHERE slug = 'knl-technology';

ALTER TABLE public.payment_schedules
  ADD COLUMN IF NOT EXISTS reference text,
  ADD COLUMN IF NOT EXISTS declared_at timestamptz,
  ADD COLUMN IF NOT EXISTS period date;

INSERT INTO public.user_roles (user_id, role)
VALUES ('5fc58694-faa2-41f0-9fe7-e44b4551234c', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;
