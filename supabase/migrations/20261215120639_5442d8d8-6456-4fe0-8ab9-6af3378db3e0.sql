ALTER TABLE public.recruit_candidates
  ADD COLUMN IF NOT EXISTS age integer CHECK (age IS NULL OR (age BETWEEN 14 AND 100)),
  ADD COLUMN IF NOT EXISTS hometown text,
  ADD COLUMN IF NOT EXISTS marital_status text,
  ADD COLUMN IF NOT EXISTS children integer CHECK (children IS NULL OR (children BETWEEN 0 AND 30)),
  ADD COLUMN IF NOT EXISTS years_experience numeric CHECK (years_experience IS NULL OR (years_experience BETWEEN 0 AND 80)),
  ADD COLUMN IF NOT EXISTS accommodation text,
  ADD COLUMN IF NOT EXISTS ai_score integer CHECK (ai_score IS NULL OR (ai_score BETWEEN 0 AND 100)),
  ADD COLUMN IF NOT EXISTS ai_reason text,
  ADD COLUMN IF NOT EXISTS ai_action text CHECK (ai_action IS NULL OR ai_action IN ('shortlist','hold','reject')),
  ADD COLUMN IF NOT EXISTS ai_screened_at timestamptz;

CREATE TABLE public.hr_shortlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  title text NOT NULL,
  client_id uuid REFERENCES public.recruit_clients(id) ON DELETE SET NULL,
  job_id uuid REFERENCES public.recruit_jobs(id) ON DELETE SET NULL,
  candidate_ids uuid[] NOT NULL,
  note text,
  created_by uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (cardinality(candidate_ids) BETWEEN 1 AND 20)
);
CREATE INDEX hr_shortlists_partner_idx ON public.hr_shortlists (partner_id, created_at DESC);
CREATE INDEX hr_shortlists_client_idx ON public.hr_shortlists (client_id);
CREATE INDEX hr_shortlists_job_idx ON public.hr_shortlists (job_id);
GRANT ALL ON public.hr_shortlists TO service_role;
ALTER TABLE public.hr_shortlists ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.hr_shortlist_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shortlist_id uuid NOT NULL REFERENCES public.hr_shortlists(id) ON DELETE CASCADE,
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.recruit_candidates(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('interview','approve','decline')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shortlist_id, candidate_id)
);
CREATE INDEX hr_shortlist_decisions_partner_idx ON public.hr_shortlist_decisions (partner_id);
CREATE INDEX hr_shortlist_decisions_candidate_idx ON public.hr_shortlist_decisions (candidate_id);
GRANT ALL ON public.hr_shortlist_decisions TO service_role;
ALTER TABLE public.hr_shortlist_decisions ENABLE ROW LEVEL SECURITY;