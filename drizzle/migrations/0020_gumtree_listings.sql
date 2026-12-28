CREATE TABLE public.gumtree_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  url text NOT NULL,
  price numeric(12,2),
  currency text NOT NULL DEFAULT 'GHS',
  status text NOT NULL DEFAULT 'listed',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.gumtree_listings TO authenticated;
GRANT ALL ON public.gumtree_listings TO service_role;

ALTER TABLE public.gumtree_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY gumtree_listings_admin ON public.gumtree_listings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));