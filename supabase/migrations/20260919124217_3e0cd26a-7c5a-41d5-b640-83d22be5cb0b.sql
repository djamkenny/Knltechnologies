ALTER TABLE public.supermarket_products
  ADD COLUMN giveaway_product_id uuid REFERENCES public.supermarket_products(id) ON DELETE SET NULL;

CREATE INDEX supermarket_products_giveaway_idx
  ON public.supermarket_products (giveaway_product_id)
  WHERE giveaway_product_id IS NOT NULL;