CREATE TABLE public.storefronts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  handle text NOT NULL UNIQUE,
  display_name text NOT NULL,
  tagline text,
  bio text,
  avatar_url text,
  background_url text,
  music_url text,
  accent text NOT NULL DEFAULT 'aurora',
  location text,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.storefronts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.storefronts TO authenticated;
GRANT ALL ON public.storefronts TO service_role;

ALTER TABLE public.storefronts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published stores are viewable by everyone"
  ON public.storefronts FOR SELECT
  USING (published = true);

CREATE POLICY "Owners can view their own store"
  ON public.storefronts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Owners can create their own store"
  ON public.storefronts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owners can update their own store"
  ON public.storefronts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owners can delete their own store"
  ON public.storefronts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TRIGGER storefronts_touch_updated_at
  BEFORE UPDATE ON public.storefronts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.store_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.storefronts(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  price numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  delivery_time text,
  image_url text,
  tags text[] NOT NULL DEFAULT '{}',
  sort integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.store_services TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_services TO authenticated;
GRANT ALL ON public.store_services TO service_role;

ALTER TABLE public.store_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active services of published stores are viewable by everyone"
  ON public.store_services FOR SELECT
  USING (
    active = true AND EXISTS (
      SELECT 1 FROM public.storefronts s
      WHERE s.id = store_id AND s.published = true
    )
  );

CREATE POLICY "Owners can view their own services"
  ON public.store_services FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()));

CREATE POLICY "Owners can create their own services"
  ON public.store_services FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()));

CREATE POLICY "Owners can update their own services"
  ON public.store_services FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()));

CREATE POLICY "Owners can delete their own services"
  ON public.store_services FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()));

CREATE INDEX store_services_store_id_idx ON public.store_services(store_id);

CREATE TRIGGER store_services_touch_updated_at
  BEFORE UPDATE ON public.store_services
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();