CREATE UNIQUE INDEX IF NOT EXISTS recruit_employees_partner_candidate_uidx
  ON public.recruit_employees (partner_id, candidate_id)
  WHERE candidate_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.record_employer_hire()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job_id uuid;
  v_client_id uuid;
  v_role text;
  v_created_by uuid;
BEGIN
  IF NEW.decision <> 'approve' THEN
    RETURN NEW;
  END IF;

  SELECT
    COALESCE(s.job_id, c.job_id),
    COALESCE(s.client_id, j.client_id),
    j.title,
    s.created_by
  INTO v_job_id, v_client_id, v_role, v_created_by
  FROM public.hr_shortlists s
  JOIN public.recruit_candidates c
    ON c.id = NEW.candidate_id AND c.partner_id = NEW.partner_id
  LEFT JOIN public.recruit_jobs j
    ON j.id = COALESCE(s.job_id, c.job_id) AND j.partner_id = NEW.partner_id
  WHERE s.id = NEW.shortlist_id AND s.partner_id = NEW.partner_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The candidate and shortlist must belong to the same agency.';
  END IF;

  INSERT INTO public.recruit_employees (
    partner_id, candidate_id, job_id, client_id, name, role, email, phone, start_date, status
  )
  SELECT
    NEW.partner_id, c.id, v_job_id, v_client_id, c.name, v_role, c.email, c.phone,
    NEW.updated_at::date, 'active'
  FROM public.recruit_candidates c
  WHERE c.id = NEW.candidate_id AND c.partner_id = NEW.partner_id
  ON CONFLICT (partner_id, candidate_id) WHERE candidate_id IS NOT NULL DO NOTHING;

  UPDATE public.recruit_candidates
  SET stage = 'placed'
  WHERE id = NEW.candidate_id AND partner_id = NEW.partner_id;

  INSERT INTO public.hr_hiring_events (
    partner_id, candidate_id, client_id, kind, scheduled_at, outcome, notes, created_by
  )
  SELECT
    NEW.partner_id, NEW.candidate_id, v_client_id, 'employer_interview', NEW.updated_at,
    'hired', 'Employer approved the candidate through their private shortlist.', v_created_by
  WHERE NOT EXISTS (
    SELECT 1 FROM public.hr_hiring_events e
    WHERE e.partner_id = NEW.partner_id
      AND e.candidate_id = NEW.candidate_id
      AND e.kind = 'employer_interview'
      AND e.outcome = 'hired'
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.record_employer_hire() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_employer_hire() TO service_role;

DROP TRIGGER IF EXISTS record_employer_hire ON public.hr_shortlist_decisions;
CREATE TRIGGER record_employer_hire
AFTER INSERT OR UPDATE OF decision ON public.hr_shortlist_decisions
FOR EACH ROW EXECUTE FUNCTION public.record_employer_hire();