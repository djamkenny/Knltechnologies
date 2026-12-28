-- lovable-cron-fallback-reviewed: 96 runs/day; posts are scheduled at randomised minutes to avoid automation patterns, so a 15-minute check is the coarsest cadence that still publishes near the intended time.
CREATE TABLE public.affiliate_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.affiliate_programs(id) ON DELETE SET NULL,
  link_id uuid REFERENCES public.affiliate_links(id) ON DELETE SET NULL,
  channel_id uuid REFERENCES public.social_channels(id) ON DELETE CASCADE,
  content_id uuid REFERENCES public.content_items(id) ON DELETE SET NULL,
  platform text NOT NULL DEFAULT '',
  account_ref text NOT NULL DEFAULT '',
  format text NOT NULL DEFAULT 'comparison',
  body text NOT NULL DEFAULT '',
  tracking_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'review',
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  posted_at timestamptz,
  external_url text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_queue TO authenticated;
GRANT ALL ON public.affiliate_queue TO service_role;
ALTER TABLE public.affiliate_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "queue admin" ON public.affiliate_queue FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "queue own partner" ON public.affiliate_queue FOR SELECT TO authenticated
  USING (partner_id IS NOT NULL AND partner_id = public.current_partner_id());
CREATE INDEX affiliate_queue_due_idx ON public.affiliate_queue(status, scheduled_at);

CREATE TABLE public.affiliate_engine (
  partner_id uuid PRIMARY KEY REFERENCES public.partners(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  auto_publish boolean NOT NULL DEFAULT false,
  posts_per_run integer NOT NULL DEFAULT 3,
  frequency_hours numeric NOT NULL DEFAULT 6,
  media_mode text NOT NULL DEFAULT 'image',
  programs jsonb NOT NULL DEFAULT '[]'::jsonb,
  channels jsonb NOT NULL DEFAULT '[]'::jsonb,
  formats jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text NOT NULL DEFAULT '',
  last_run_at timestamptz,
  last_status text,
  last_error text,
  runs integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_engine TO authenticated;
GRANT ALL ON public.affiliate_engine TO service_role;
ALTER TABLE public.affiliate_engine ENABLE ROW LEVEL SECURITY;
CREATE POLICY "engine admin" ON public.affiliate_engine FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "engine own partner" ON public.affiliate_engine FOR SELECT TO authenticated
  USING (partner_id IS NOT NULL AND partner_id = public.current_partner_id());

CREATE TRIGGER affiliate_queue_touch BEFORE UPDATE ON public.affiliate_queue
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER affiliate_engine_touch BEFORE UPDATE ON public.affiliate_engine
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

select cron.schedule(
  'affiliate-engine-quarter-hour',
  '*/15 * * * *',
  replace(command, '/api/public/awareness/run', '/api/public/affiliate/run')
)
from cron.job
where jobname = 'awareness-engine-hourly';

ALTER TABLE public.supermarket_products
  ADD COLUMN giveaway_product_id uuid REFERENCES public.supermarket_products(id) ON DELETE SET NULL;

CREATE INDEX supermarket_products_giveaway_idx
  ON public.supermarket_products (giveaway_product_id)
  WHERE giveaway_product_id IS NOT NULL;

CREATE TABLE public.home_style_automation_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  enabled boolean NOT NULL DEFAULT false,
  frequency_hours numeric NOT NULL DEFAULT 24,
  platform text NOT NULL DEFAULT 'instagram',
  style text NOT NULL DEFAULT 'promotional',
  generate_flyer boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  cycle integer NOT NULL DEFAULT 1,
  last_run_at timestamptz,
  last_status text,
  last_error text,
  paused_reason text,
  runs integer NOT NULL DEFAULT 0,
  lease_token uuid,
  lease_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.home_style_automation_settings TO authenticated;
GRANT ALL ON public.home_style_automation_settings TO service_role;
ALTER TABLE public.home_style_automation_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Home Style automation admin access" ON public.home_style_automation_settings
  FOR ALL TO authenticated
  USING (public.is_supermarket_manager())
  WITH CHECK (public.is_supermarket_manager());
CREATE TRIGGER home_style_automation_settings_touch
  BEFORE UPDATE ON public.home_style_automation_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.home_style_automation_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.supermarket_products(id) ON DELETE CASCADE,
  product_revision timestamptz NOT NULL,
  cycle integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'processing', 'review', 'skipped', 'failed')),
  content_id uuid REFERENCES public.content_items(id) ON DELETE SET NULL,
  attempt_count integer NOT NULL DEFAULT 0,
  last_error text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, product_revision, cycle)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.home_style_automation_queue TO authenticated;
GRANT ALL ON public.home_style_automation_queue TO service_role;
ALTER TABLE public.home_style_automation_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Home Style queue admin access" ON public.home_style_automation_queue
  FOR ALL TO authenticated
  USING (public.is_supermarket_manager())
  WITH CHECK (public.is_supermarket_manager());
CREATE INDEX home_style_automation_queue_work_idx
  ON public.home_style_automation_queue(status, cycle, created_at);
CREATE TRIGGER home_style_automation_queue_touch
  BEFORE UPDATE ON public.home_style_automation_queue
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.claim_home_style_automation(_lease_token uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  claimed integer;
BEGIN
  INSERT INTO public.home_style_automation_settings (id)
  VALUES (true)
  ON CONFLICT (id) DO NOTHING;

  UPDATE public.home_style_automation_settings
  SET lease_token = _lease_token,
      lease_expires_at = now() + interval '10 minutes'
  WHERE id = true
    AND (lease_expires_at IS NULL OR lease_expires_at < now());
  GET DIAGNOSTICS claimed = ROW_COUNT;
  RETURN claimed = 1;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_home_style_automation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_home_style_automation(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.release_home_style_automation(_lease_token uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.home_style_automation_settings
  SET lease_token = NULL, lease_expires_at = NULL
  WHERE id = true AND lease_token = _lease_token
$$;
REVOKE ALL ON FUNCTION public.release_home_style_automation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_home_style_automation(uuid) TO service_role;

INSERT INTO public.home_style_automation_settings (id)
VALUES (true)
ON CONFLICT (id) DO NOTHING;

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