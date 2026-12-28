
-- ============ seller applications ============
CREATE TABLE public.seller_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  email text NOT NULL,
  full_name text NOT NULL,
  business_name text NOT NULL,
  phone text NOT NULL,
  region text NOT NULL,
  city text,
  category text NOT NULL DEFAULT '',
  about text NOT NULL DEFAULT '',
  document_url text,
  status text NOT NULL DEFAULT 'pending',
  decline_reason text,
  store_id uuid REFERENCES public.storefronts(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

GRANT SELECT, INSERT, UPDATE ON public.seller_applications TO authenticated;
GRANT ALL ON public.seller_applications TO service_role;
ALTER TABLE public.seller_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Applicants read own application" ON public.seller_applications
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Applicants create own application" ON public.seller_applications
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admins update applications" ON public.seller_applications
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER seller_applications_touch_updated_at BEFORE UPDATE ON public.seller_applications
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ combos ============
CREATE TABLE public.combos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  kind text NOT NULL DEFAULT 'bundle',
  wholesale_price numeric NOT NULL DEFAULT 0,
  suggested_unit_price numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  stock integer NOT NULL DEFAULT 0,
  sort integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.combos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.combos TO authenticated;
GRANT ALL ON public.combos TO service_role;
ALTER TABLE public.combos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads active combos" ON public.combos
  FOR SELECT TO anon, authenticated USING (active OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage combos" ON public.combos
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER combos_touch_updated_at BEFORE UPDATE ON public.combos
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ combo items ============
CREATE TABLE public.combo_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  combo_id uuid NOT NULL REFERENCES public.combos(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.supermarket_products(id) ON DELETE SET NULL,
  name text NOT NULL,
  image_url text,
  qty integer NOT NULL DEFAULT 1,
  suggested_unit_price numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX combo_items_combo_idx ON public.combo_items (combo_id);

GRANT SELECT ON public.combo_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.combo_items TO authenticated;
GRANT ALL ON public.combo_items TO service_role;
ALTER TABLE public.combo_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads items of visible combos" ON public.combo_items
  FOR SELECT TO anon, authenticated USING (
    EXISTS (SELECT 1 FROM public.combos c WHERE c.id = combo_id AND (c.active OR public.has_role(auth.uid(), 'admin')))
  );
CREATE POLICY "Admins manage combo items" ON public.combo_items
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ combo orders ============
CREATE TABLE public.combo_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL,
  combo_id uuid NOT NULL REFERENCES public.combos(id) ON DELETE RESTRICT,
  buyer_email text NOT NULL,
  buyer_name text NOT NULL DEFAULT '',
  qty integer NOT NULL DEFAULT 1,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  status text NOT NULL DEFAULT 'pending',
  provider text NOT NULL DEFAULT 'paystack',
  payment_ref text UNIQUE,
  released boolean NOT NULL DEFAULT false,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX combo_orders_buyer_idx ON public.combo_orders (buyer_id);

GRANT SELECT ON public.combo_orders TO authenticated;
GRANT ALL ON public.combo_orders TO service_role;
ALTER TABLE public.combo_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Buyers read own combo orders" ON public.combo_orders
  FOR SELECT TO authenticated USING (buyer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER combo_orders_touch_updated_at BEFORE UPDATE ON public.combo_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ reseller inventory ============
CREATE TABLE public.reseller_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  order_id uuid REFERENCES public.combo_orders(id) ON DELETE SET NULL,
  combo_id uuid REFERENCES public.combos(id) ON DELETE SET NULL,
  product_id uuid REFERENCES public.supermarket_products(id) ON DELETE SET NULL,
  listing_id uuid REFERENCES public.store_services(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  suggested_price numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  qty_total integer NOT NULL DEFAULT 0,
  qty_listed integer NOT NULL DEFAULT 0,
  qty_sold integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reseller_inventory_owner_idx ON public.reseller_inventory (owner_id);

GRANT SELECT, UPDATE ON public.reseller_inventory TO authenticated;
GRANT ALL ON public.reseller_inventory TO service_role;
ALTER TABLE public.reseller_inventory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sellers read own stock" ON public.reseller_inventory
  FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Sellers update own stock" ON public.reseller_inventory
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE TRIGGER reseller_inventory_touch_updated_at BEFORE UPDATE ON public.reseller_inventory
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
