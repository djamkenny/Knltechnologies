ALTER TABLE public.seller_applications
  ADD COLUMN IF NOT EXISTS wants_store boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS store_plan text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS industry text NOT NULL DEFAULT '';
ALTER TABLE public.business_profiles
  ADD COLUMN IF NOT EXISTS industry text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS account jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS documents jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS doc_analysis text NOT NULL DEFAULT '';
COMMENT ON COLUMN public.business_profiles.steps IS 'DEPRECATED: replaced by account/industry/stage/documents setup';
COMMENT ON COLUMN public.business_profiles.completed_steps IS 'DEPRECATED: progress now derived from new setup fields';