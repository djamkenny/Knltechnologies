ALTER TABLE public.hr_hiring_events
  ADD COLUMN IF NOT EXISTS preparation text NOT NULL DEFAULT '';

CREATE TABLE public.hr_candidate_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.recruit_candidates(id) ON DELETE CASCADE,
  method text NOT NULL CHECK (method IN ('call', 'whatsapp', 'in_person', 'other')),
  outcome text NOT NULL CHECK (outcome IN ('confirmed', 'no_answer', 'callback', 'info_sent', 'not_interested', 'other')),
  notes text NOT NULL DEFAULT '',
  contacted_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX hr_candidate_contacts_partner_candidate_date_idx
  ON public.hr_candidate_contacts (partner_id, candidate_id, contacted_at DESC);

GRANT ALL ON public.hr_candidate_contacts TO service_role;
ALTER TABLE public.hr_candidate_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY hr_candidate_contacts_service
  ON public.hr_candidate_contacts TO service_role
  USING (true) WITH CHECK (true);
