DROP POLICY "Active supermarket products are public" ON public.supermarket_products;
CREATE POLICY "Active supermarket products are public"
  ON public.supermarket_products FOR SELECT
  USING (active);
CREATE POLICY "Manager can read all supermarket products"
  ON public.supermarket_products FOR SELECT
  TO authenticated
  USING (public.is_supermarket_manager());