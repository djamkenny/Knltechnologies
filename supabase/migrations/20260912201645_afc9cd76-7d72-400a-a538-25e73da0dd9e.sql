GRANT SELECT ON public.supermarket_products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supermarket_products TO authenticated;
GRANT ALL ON public.supermarket_products TO service_role;
GRANT SELECT, UPDATE ON public.supermarket_orders TO authenticated;
GRANT ALL ON public.supermarket_orders TO service_role;