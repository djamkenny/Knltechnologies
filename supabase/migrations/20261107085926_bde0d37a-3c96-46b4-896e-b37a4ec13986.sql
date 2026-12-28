CREATE TABLE public.knl_ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT '',
  image_url text NOT NULL,
  link_url text NOT NULL DEFAULT '',
  label text NOT NULL DEFAULT 'KnL Ad',
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.knl_ads TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.knl_ads TO authenticated;
GRANT ALL ON public.knl_ads TO service_role;
ALTER TABLE public.knl_ads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone sees active ads" ON public.knl_ads FOR SELECT TO anon, authenticated USING (active = true);
CREATE POLICY "Admins manage ads" ON public.knl_ads FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));