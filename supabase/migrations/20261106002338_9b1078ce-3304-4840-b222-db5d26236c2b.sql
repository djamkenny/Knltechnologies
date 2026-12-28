CREATE TABLE public.public_reels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid,
  submitted_by uuid,
  source_content_id uuid,
  title text NOT NULL DEFAULT '',
  caption text NOT NULL DEFAULT '',
  business_name text NOT NULL DEFAULT '',
  video_url text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
GRANT SELECT ON public.public_reels TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.public_reels TO authenticated;
GRANT ALL ON public.public_reels TO service_role;
ALTER TABLE public.public_reels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone sees approved reels" ON public.public_reels FOR SELECT TO anon, authenticated USING (status = 'approved');
CREATE POLICY "Submitters see own reels" ON public.public_reels FOR SELECT TO authenticated USING (submitted_by = auth.uid());
CREATE POLICY "Admins manage reels" ON public.public_reels FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX public_reels_status_idx ON public.public_reels(status, sort_order, created_at DESC);
CREATE UNIQUE INDEX public_reels_source_uidx ON public.public_reels(source_content_id) WHERE source_content_id IS NOT NULL;

CREATE POLICY "admins upload reel videos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'reels' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins read reel videos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'reels' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins delete reel videos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'reels' AND public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.reel_likes (
 reel_id uuid NOT NULL REFERENCES public.public_reels(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (reel_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.reel_likes TO authenticated;
GRANT ALL ON public.reel_likes TO service_role;
ALTER TABLE public.reel_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY likes_owner_read ON public.reel_likes FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY likes_owner_insert ON public.reel_likes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.public_reels r WHERE r.id = reel_id AND r.status = 'approved'));
CREATE POLICY likes_owner_delete ON public.reel_likes FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.reel_comments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reel_id uuid NOT NULL REFERENCES public.public_reels(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 author_name text NOT NULL DEFAULT 'KnL member',
 body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.reel_comments TO anon;
GRANT SELECT, INSERT, DELETE ON public.reel_comments TO authenticated;
GRANT ALL ON public.reel_comments TO service_role;
ALTER TABLE public.reel_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY comments_public_read ON public.reel_comments FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.public_reels r WHERE r.id = reel_id AND r.status = 'approved'));
CREATE POLICY comments_owner_read ON public.reel_comments FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY comments_owner_insert ON public.reel_comments FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.public_reels r WHERE r.id = reel_id AND r.status = 'approved'));
CREATE POLICY comments_owner_or_admin_delete ON public.reel_comments FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE INDEX reel_comments_reel_date ON public.reel_comments(reel_id, created_at DESC);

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
REVOKE ALL ON FUNCTION public.post_guest_reel_comment(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.post_guest_reel_comment(uuid, text, text, text) TO service_role;

CREATE TABLE public.reel_guest_likes (
 reel_id uuid NOT NULL REFERENCES public.public_reels(id) ON DELETE CASCADE,
 visitor_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (reel_id, visitor_id)
);
GRANT ALL ON public.reel_guest_likes TO service_role;
ALTER TABLE public.reel_guest_likes ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.reel_engagement_counts() RETURNS TABLE (reel_id uuid, likes bigint, comments bigint)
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
REVOKE ALL ON FUNCTION public.set_guest_reel_like(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_guest_reel_like(uuid, uuid, boolean) TO service_role;

CREATE TABLE public.reel_profile_followers (
  visitor_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.reel_profile_followers TO service_role;
ALTER TABLE public.reel_profile_followers ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reel_profile_follower_count()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT count(*)::int FROM public.reel_profile_followers $$;
GRANT EXECUTE ON FUNCTION public.reel_profile_follower_count() TO anon, authenticated, service_role;

ALTER TABLE public.public_reels ADD COLUMN IF NOT EXISTS thumbnail_url text;
COMMENT ON COLUMN public.public_reels.thumbnail_url IS 'Optional uploaded cover picture used as the video poster before playback.';