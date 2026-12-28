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