CREATE TABLE public.store_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.storefronts(id) ON DELETE CASCADE,
  service_id uuid REFERENCES public.store_services(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text NOT NULL,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.store_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_reviews TO authenticated;
GRANT ALL ON public.store_reviews TO service_role;

ALTER TABLE public.store_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published reviews are public"
ON public.store_reviews
FOR SELECT
TO anon, authenticated
USING (
  published = true
  AND EXISTS (
    SELECT 1 FROM public.storefronts
    WHERE storefronts.id = store_reviews.store_id
      AND storefronts.published = true
  )
);

CREATE POLICY "Admins can read every review"
ON public.store_reviews
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can create reviews"
ON public.store_reviews
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update reviews"
ON public.store_reviews
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete reviews"
ON public.store_reviews
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER store_reviews_touch_updated_at
BEFORE UPDATE ON public.store_reviews
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX store_reviews_store_published_idx
ON public.store_reviews (store_id, published, created_at DESC);

CREATE INDEX store_reviews_service_idx
ON public.store_reviews (service_id)
WHERE service_id IS NOT NULL;