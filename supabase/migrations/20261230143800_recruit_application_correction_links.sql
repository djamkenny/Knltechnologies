CREATE TABLE public.recruit_application_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.recruit_candidates(id) ON DELETE CASCADE,
  response_id uuid NOT NULL REFERENCES public.recruit_form_responses(id) ON DELETE CASCADE,
  requested_fields jsonb NOT NULL CHECK (jsonb_typeof(requested_fields) = 'array'),
  instructions text NOT NULL CHECK (length(trim(instructions)) BETWEEN 5 AND 2000),
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  previous_answers jsonb,
  submitted_answers jsonb,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX recruit_application_updates_partner_candidate_idx
  ON public.recruit_application_updates (partner_id, candidate_id, created_at DESC);
CREATE UNIQUE INDEX recruit_application_updates_one_pending_idx
  ON public.recruit_application_updates (response_id)
  WHERE status = 'pending';

ALTER TABLE public.recruit_application_updates ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.recruit_application_updates TO authenticated;
GRANT ALL ON public.recruit_application_updates TO service_role;
CREATE POLICY "Read own partner application updates"
  ON public.recruit_application_updates
  FOR SELECT TO authenticated
  USING (
    partner_id = (SELECT public.current_partner_id())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  );

CREATE OR REPLACE FUNCTION public.issue_recruit_application_update(
  _partner_id uuid,
  _candidate_id uuid,
  _response_id uuid,
  _token_hash text,
  _requested_fields jsonb,
  _instructions text,
  _created_by uuid
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_id uuid;
BEGIN
  IF jsonb_typeof(_requested_fields) <> 'array'
    OR jsonb_array_length(_requested_fields) = 0
    OR EXISTS (
      SELECT 1
      FROM jsonb_array_elements(_requested_fields) AS field(value)
      WHERE jsonb_typeof(field.value) <> 'string'
        OR length(field.value #>> '{}') NOT BETWEEN 1 AND 40
    )
    OR length(trim(_instructions)) NOT BETWEEN 5 AND 2000
    OR length(_token_hash) <> 64
  THEN
    RAISE EXCEPTION 'Invalid application update request.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.recruit_candidates candidate
    JOIN public.recruit_form_responses response
      ON response.id = candidate.response_id
     AND response.partner_id = candidate.partner_id
    JOIN public.recruit_forms form
      ON form.id = response.form_id
     AND form.partner_id = response.partner_id
    WHERE candidate.id = _candidate_id
      AND candidate.partner_id = _partner_id
      AND response.id = _response_id
      AND form.kind = 'application'
  ) THEN
    RAISE EXCEPTION 'Application not found in this agency.';
  END IF;

  UPDATE public.recruit_application_updates
  SET status = 'cancelled'
  WHERE partner_id = _partner_id
    AND response_id = _response_id
    AND status = 'pending';

  INSERT INTO public.recruit_application_updates (
    partner_id, candidate_id, response_id, requested_fields,
    instructions, token_hash, created_by
  )
  VALUES (
    _partner_id, _candidate_id, _response_id, _requested_fields,
    trim(_instructions), _token_hash, _created_by
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_recruit_application_update(
  _token_hash text,
  _answers jsonb,
  _candidate_changes jsonb
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  request_row public.recruit_application_updates%ROWTYPE;
  original_answers jsonb;
BEGIN
  SELECT * INTO request_row
  FROM public.recruit_application_updates
  WHERE token_hash = _token_hash
  FOR UPDATE;

  IF NOT FOUND
    OR request_row.status <> 'pending'
    OR request_row.expires_at <= now()
  THEN
    RAISE EXCEPTION 'This application update link has expired or was already used.';
  END IF;

  IF jsonb_typeof(_answers) <> 'object'
    OR _answers = '{}'::jsonb
    OR EXISTS (
      SELECT 1
      FROM jsonb_each(_answers) AS answer(key, value)
      WHERE jsonb_typeof(answer.value) <> 'string'
        OR NOT (request_row.requested_fields @> jsonb_build_array(answer.key))
    )
    OR jsonb_typeof(_candidate_changes) <> 'object'
    OR EXISTS (
      SELECT 1
      FROM jsonb_object_keys(_candidate_changes) AS change(key)
      WHERE change.key NOT IN (
        'name', 'email', 'phone', 'skills', 'experience', 'age', 'hometown',
        'marital_status', 'children', 'years_experience', 'accommodation',
        'job_category', 'preferred_location'
      )
    )
  THEN
    RAISE EXCEPTION 'Invalid application update answers.';
  END IF;

  SELECT answers INTO original_answers
  FROM public.recruit_form_responses
  WHERE id = request_row.response_id
    AND partner_id = request_row.partner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The original application is no longer available.';
  END IF;

  UPDATE public.recruit_form_responses
  SET answers = original_answers || _answers
  WHERE id = request_row.response_id
    AND partner_id = request_row.partner_id;

  UPDATE public.recruit_candidates
  SET name = CASE WHEN _candidate_changes ? 'name' THEN _candidate_changes->>'name' ELSE name END,
      email = CASE WHEN _candidate_changes ? 'email' THEN NULLIF(_candidate_changes->>'email', '') ELSE email END,
      phone = CASE WHEN _candidate_changes ? 'phone' THEN NULLIF(_candidate_changes->>'phone', '') ELSE phone END,
      skills = CASE WHEN _candidate_changes ? 'skills' THEN NULLIF(_candidate_changes->>'skills', '') ELSE skills END,
      experience = CASE WHEN _candidate_changes ? 'experience' THEN NULLIF(_candidate_changes->>'experience', '') ELSE experience END,
      age = CASE WHEN _candidate_changes ? 'age' THEN NULLIF(_candidate_changes->>'age', '')::integer ELSE age END,
      hometown = CASE WHEN _candidate_changes ? 'hometown' THEN NULLIF(_candidate_changes->>'hometown', '') ELSE hometown END,
      marital_status = CASE WHEN _candidate_changes ? 'marital_status' THEN NULLIF(_candidate_changes->>'marital_status', '') ELSE marital_status END,
      children = CASE WHEN _candidate_changes ? 'children' THEN NULLIF(_candidate_changes->>'children', '')::integer ELSE children END,
      years_experience = CASE WHEN _candidate_changes ? 'years_experience' THEN NULLIF(_candidate_changes->>'years_experience', '')::numeric ELSE years_experience END,
      accommodation = CASE WHEN _candidate_changes ? 'accommodation' THEN NULLIF(_candidate_changes->>'accommodation', '') ELSE accommodation END,
      job_category = CASE WHEN _candidate_changes ? 'job_category' THEN NULLIF(_candidate_changes->>'job_category', '') ELSE job_category END,
      preferred_location = CASE WHEN _candidate_changes ? 'preferred_location' THEN NULLIF(_candidate_changes->>'preferred_location', '') ELSE preferred_location END
  WHERE id = request_row.candidate_id
    AND partner_id = request_row.partner_id
    AND response_id = request_row.response_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The candidate record is no longer available.';
  END IF;

  UPDATE public.recruit_application_updates
  SET status = 'completed',
      previous_answers = original_answers,
      submitted_answers = _answers,
      completed_at = now()
  WHERE id = request_row.id;

  RETURN request_row.candidate_id;
END;
$$;

REVOKE ALL ON FUNCTION public.issue_recruit_application_update(uuid, uuid, uuid, text, jsonb, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_recruit_application_update(text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_recruit_application_update(uuid, uuid, uuid, text, jsonb, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_recruit_application_update(text, jsonb, jsonb) TO service_role;
