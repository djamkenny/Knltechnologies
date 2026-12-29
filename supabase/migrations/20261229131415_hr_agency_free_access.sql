ALTER TABLE public.hr_agencies
  ADD COLUMN IF NOT EXISTS free_access boolean NOT NULL DEFAULT false;
