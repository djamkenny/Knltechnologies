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
CREATE FUNCTION public.reel_engagement_counts() RETURNS TABLE (reel_id uuid, likes bigint, comments bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT r.id, (SELECT count(*) FROM public.reel_likes l WHERE l.reel_id = r.id), (SELECT count(*) FROM public.reel_comments c WHERE c.reel_id = r.id)
 FROM public.public_reels r WHERE r.status = 'approved';
$$;
REVOKE ALL ON FUNCTION public.reel_engagement_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reel_engagement_counts() TO anon, authenticated, service_role;