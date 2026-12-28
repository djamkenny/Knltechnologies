CREATE TABLE public.os_brand_characters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.os_brand_characters TO authenticated;
GRANT ALL ON public.os_brand_characters TO service_role;
ALTER TABLE public.os_brand_characters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own characters" ON public.os_brand_characters FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.os_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'text',
  content_type text NOT NULL DEFAULT 'text_post',
  character_id uuid,
  product text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  price text NOT NULL DEFAULT '',
  style text NOT NULL DEFAULT '',
  length text NOT NULL DEFAULT '',
  background text NOT NULL DEFAULT '',
  caption text,
  image_url text,
  video_url text,
  video_job text,
  status text NOT NULL DEFAULT 'generating',
  error text,
  scheduled_for timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.os_content TO authenticated;
GRANT ALL ON public.os_content TO service_role;
ALTER TABLE public.os_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own content" ON public.os_content FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));
CREATE INDEX os_content_partner_idx ON public.os_content(partner_id, created_at DESC);