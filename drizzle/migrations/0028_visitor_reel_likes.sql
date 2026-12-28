CREATE TABLE public.reel_guest_likes (
 reel_id uuid NOT NULL REFERENCES public.public_reels(id) ON DELETE CASCADE,
 visitor_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (reel_id, visitor_id)
);
GRANT ALL ON public.reel_guest_likes TO service_role;
ALTER TABLE public.reel_guest_likes ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reel_engagement_counts() RETURNS TABLE (reel_id uuid, likes bigint, comments bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT r.id,
 (SELECT count(*) FROM public.reel_likes l WHERE l.reel_id = r.id) + (SELECT count(*) FROM public.reel_guest_likes g WHERE g.reel_id = r.id),
 (SELECT count(*) FROM public.reel_comments c WHERE c.reel_id = r.id)
 FROM public.public_reels r WHERE r.status = 'approved';
$$;
REVOKE ALL ON FUNCTION public.reel_engagement_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reel_engagement_counts() TO anon, authenticated, service_role;
CREATE FUNCTION public.set_guest_reel_like(_reel uuid, _visitor uuid, _liked boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF _visitor IS NULL OR _liked IS NULL THEN RAISE EXCEPTION 'Invalid like'; END IF;
 IF _liked THEN
  PERFORM 1 FROM public.public_reels WHERE id = _reel AND status = 'approved' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reel unavailable'; END IF;
  INSERT INTO public.reel_guest_likes(reel_id, visitor_id) VALUES (_reel, _visitor) ON CONFLICT DO NOTHING;
 ELSE
  DELETE FROM public.reel_guest_likes WHERE reel_id = _reel AND visitor_id = _visitor;
 END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.set_guest_reel_like(uuid, uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_guest_reel_like(uuid, uuid, boolean) TO service_role;