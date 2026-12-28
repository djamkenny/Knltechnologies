CREATE TABLE public.social_sequence_runner (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  token text NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  endpoint text NOT NULL,
  last_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.social_sequence_runner TO service_role;
ALTER TABLE public.social_sequence_runner ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Only the server reads the sequence runner" ON public.social_sequence_runner FOR SELECT TO authenticated USING (false);
INSERT INTO public.social_sequence_runner (endpoint) VALUES ('https://knlmall.knltechnologies.com/api/public/social/sequences-run');

DROP FUNCTION public.claim_social_sequence_item(uuid, uuid);
CREATE FUNCTION public.claim_social_sequence_item(_sequence uuid, _partner uuid, _due_only boolean DEFAULT false) RETURNS SETOF public.social_sequence_items LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.social_sequences; i public.social_sequence_items; BEGIN
  SELECT * INTO s FROM public.social_sequences WHERE id = _sequence AND partner_id = _partner AND status = 'ready' FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO i FROM public.social_sequence_items WHERE sequence_id = s.id AND status <> 'published' ORDER BY position LIMIT 1 FOR UPDATE;
  IF NOT FOUND OR i.status <> 'pending' OR (_due_only AND i.planned_at > now()) THEN RETURN; END IF;
  RETURN QUERY UPDATE public.social_sequence_items SET status = 'posting' WHERE id = i.id RETURNING *;
END $$;
REVOKE ALL ON FUNCTION public.claim_social_sequence_item(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_social_sequence_item(uuid, uuid, boolean) TO service_role;

CREATE FUNCTION public.run_social_sequences() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.social_sequence_runner; BEGIN
  SELECT * INTO r FROM public.social_sequence_runner LIMIT 1;
  IF NOT FOUND THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.social_sequence_items i JOIN public.social_sequences s ON s.id = i.sequence_id WHERE s.status = 'ready' AND i.status = 'pending' AND i.planned_at <= now()) THEN RETURN; END IF;
  PERFORM net.http_post(url := r.endpoint, headers := jsonb_build_object('content-type', 'application/json', 'x-runner-token', r.token), body := '{}'::jsonb, timeout_milliseconds := 120000);
  UPDATE public.social_sequence_runner SET last_run_at = now();
END $$;
REVOKE ALL ON FUNCTION public.run_social_sequences() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_social_sequences() TO service_role;

SELECT cron.schedule('social-sequences-hourly', '0 * * * *', $$SELECT public.run_social_sequences()$$);