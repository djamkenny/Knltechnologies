CREATE TABLE public.reel_comment_rate_limits (
 fingerprint text PRIMARY KEY,
 window_start timestamptz NOT NULL DEFAULT now(),
 submissions integer NOT NULL DEFAULT 0
);
GRANT ALL ON public.reel_comment_rate_limits TO service_role;
ALTER TABLE public.reel_comment_rate_limits ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.post_guest_reel_comment(_reel uuid, _name text, _body text, _fingerprint text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _count integer; _id uuid;
BEGIN
 IF char_length(btrim(_body)) NOT BETWEEN 1 AND 1000 OR char_length(btrim(_name)) NOT BETWEEN 1 AND 80 OR char_length(_fingerprint) <> 64 THEN
  RAISE EXCEPTION 'Invalid comment';
 END IF;
 PERFORM 1 FROM public.public_reels WHERE id = _reel AND status = 'approved' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'This reel is not available for comments.'; END IF;
 INSERT INTO public.reel_comment_rate_limits(fingerprint, window_start, submissions) VALUES (_fingerprint, now(), 1)
 ON CONFLICT (fingerprint) DO UPDATE SET
 submissions = CASE WHEN public.reel_comment_rate_limits.window_start < now() - interval '10 minutes' THEN 1 ELSE public.reel_comment_rate_limits.submissions + 1 END,
 window_start = CASE WHEN public.reel_comment_rate_limits.window_start < now() - interval '10 minutes' THEN now() ELSE public.reel_comment_rate_limits.window_start END
 RETURNING submissions INTO _count;
 IF _count > 5 THEN RAISE EXCEPTION 'Please wait a few minutes before commenting again.'; END IF;
 INSERT INTO public.reel_comments(reel_id, user_id, author_name, body)
 VALUES (_reel, '00000000-0000-0000-0000-000000000000', btrim(_name), btrim(_body)) RETURNING id INTO _id;
 RETURN _id;
END;
$$;
REVOKE ALL ON FUNCTION public.post_guest_reel_comment(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.post_guest_reel_comment(uuid, text, text, text) TO service_role;