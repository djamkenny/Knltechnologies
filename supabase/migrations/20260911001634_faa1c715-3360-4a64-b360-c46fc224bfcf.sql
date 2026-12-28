CREATE TABLE public.awareness_settings (
  partner_id uuid PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  auto_publish boolean NOT NULL DEFAULT false,
  media_mode text NOT NULL DEFAULT 'image',
  frequency_hours integer NOT NULL DEFAULT 24,
  platform text NOT NULL DEFAULT 'instagram',
  focus text NOT NULL DEFAULT 'mixed',
  notes text NOT NULL DEFAULT '',
  last_run_at timestamptz,
  last_status text,
  last_error text,
  runs integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.awareness_settings TO service_role;
ALTER TABLE public.awareness_settings ENABLE ROW LEVEL SECURITY;