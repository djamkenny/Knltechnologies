CREATE TABLE public.hr_candidate_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.recruit_candidates(id) ON DELETE CASCADE,
  hiring_event_id uuid NOT NULL REFERENCES public.hr_hiring_events(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 150),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
  fields jsonb NOT NULL CHECK (jsonb_typeof(fields) = 'array'),
  token uuid NOT NULL UNIQUE,
  answers jsonb,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  is_open boolean NOT NULL DEFAULT true,
  CHECK (answers IS NULL OR jsonb_typeof(answers) = 'object')
);

CREATE INDEX hr_candidate_forms_partner_candidate_date_idx
  ON public.hr_candidate_forms (partner_id, candidate_id, created_at DESC);
CREATE INDEX hr_candidate_forms_appointment_idx
  ON public.hr_candidate_forms (partner_id, hiring_event_id);

GRANT ALL ON public.hr_candidate_forms TO service_role;
ALTER TABLE public.hr_candidate_forms ENABLE ROW LEVEL SECURITY;
CREATE POLICY hr_candidate_forms_service
  ON public.hr_candidate_forms TO service_role
  USING (true) WITH CHECK (true);
