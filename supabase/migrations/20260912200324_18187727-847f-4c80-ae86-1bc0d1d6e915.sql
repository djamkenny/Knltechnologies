CREATE OR REPLACE FUNCTION public.is_supermarket_manager()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND lower(p.email) = 'beamahnenoch@gmail.com'
  ) OR public.has_role(auth.uid(), 'admin');
$$;

CREATE TABLE public.supermarket_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  aisle text NOT NULL DEFAULT 'General',
  brand text,
  unit text,
  price numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  image_url text,
  stock integer NOT NULL DEFAULT 0,
  featured boolean NOT NULL DEFAULT false,
  sort integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.supermarket_products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supermarket_products TO authenticated;
GRANT ALL ON public.supermarket_products TO service_role;

ALTER TABLE public.supermarket_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active supermarket products are public"
  ON public.supermarket_products FOR SELECT
  USING (active OR public.is_supermarket_manager());

CREATE POLICY "Manager can add supermarket products"
  ON public.supermarket_products FOR INSERT TO authenticated
  WITH CHECK (public.is_supermarket_manager());

CREATE POLICY "Manager can edit supermarket products"
  ON public.supermarket_products FOR UPDATE TO authenticated
  USING (public.is_supermarket_manager())
  WITH CHECK (public.is_supermarket_manager());

CREATE POLICY "Manager can remove supermarket products"
  ON public.supermarket_products FOR DELETE TO authenticated
  USING (public.is_supermarket_manager());

CREATE TRIGGER supermarket_products_touch_updated_at
  BEFORE UPDATE ON public.supermarket_products
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.supermarket_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  email text NOT NULL,
  phone text,
  address text,
  note text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, UPDATE ON public.supermarket_orders TO authenticated;
GRANT ALL ON public.supermarket_orders TO service_role;

ALTER TABLE public.supermarket_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Manager can view supermarket orders"
  ON public.supermarket_orders FOR SELECT TO authenticated
  USING (public.is_supermarket_manager());

CREATE POLICY "Manager can update supermarket orders"
  ON public.supermarket_orders FOR UPDATE TO authenticated
  USING (public.is_supermarket_manager())
  WITH CHECK (public.is_supermarket_manager());

CREATE TRIGGER supermarket_orders_touch_updated_at
  BEFORE UPDATE ON public.supermarket_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX supermarket_products_aisle_idx ON public.supermarket_products (aisle, sort);
CREATE INDEX supermarket_orders_created_idx ON public.supermarket_orders (created_at DESC);