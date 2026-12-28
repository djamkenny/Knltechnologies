CREATE TABLE public.business_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  customer_name text,
  customer_phone text,
  item text NOT NULL,
  qty integer NOT NULL DEFAULT 1 CHECK (qty > 0),
  amount numeric NOT NULL DEFAULT 0 CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'GHS',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','delivered','cancelled')),
  sold_on date NOT NULL DEFAULT current_date,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.business_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'other',
  description text NOT NULL,
  amount numeric NOT NULL DEFAULT 0 CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'GHS',
  spent_on date NOT NULL DEFAULT current_date,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.business_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  name text NOT NULL,
  sku text,
  unit_cost numeric NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  price numeric NOT NULL DEFAULT 0 CHECK (price >= 0),
  stock integer NOT NULL DEFAULT 0,
  reorder_level integer NOT NULL DEFAULT 5,
  currency text NOT NULL DEFAULT 'GHS',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.business_sales(partner_id, sold_on DESC);
CREATE INDEX ON public.business_expenses(partner_id, spent_on DESC);
CREATE INDEX ON public.business_products(partner_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_sales TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_products TO authenticated;
GRANT ALL ON public.business_sales, public.business_expenses, public.business_products TO service_role;

ALTER TABLE public.business_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own account or admin" ON public.business_sales FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own account or admin" ON public.business_expenses FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own account or admin" ON public.business_products FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER business_sales_touch BEFORE UPDATE ON public.business_sales FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER business_products_touch BEFORE UPDATE ON public.business_products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();