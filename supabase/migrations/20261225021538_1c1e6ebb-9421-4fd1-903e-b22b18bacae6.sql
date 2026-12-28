ALTER TABLE public.recruit_clients
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS requirements text;
ALTER TABLE public.recruit_jobs
  ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.recruit_candidates
  ADD COLUMN IF NOT EXISTS job_category text,
  ADD COLUMN IF NOT EXISTS preferred_location text;
ALTER TABLE public.hr_agencies
  ADD COLUMN IF NOT EXISTS auto_screen_system boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS auto_screen_ai boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS recruit_candidates_partner_category_idx ON public.recruit_candidates (partner_id, job_category);