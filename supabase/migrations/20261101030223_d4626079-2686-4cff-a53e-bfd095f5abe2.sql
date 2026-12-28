CREATE TABLE public.awareness_settings (
  partner_id uuid PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  auto_publish boolean NOT NULL DEFAULT false,
  media_mode text NOT NULL DEFAULT 'image',
  frequency_hours integer NOT NULL DEFAULT 24,
  platform text NOT NULL DEFAULT 'instagram',
  focus text NOT NULL DEFAULT 'mixed',
  notes text NOT NULL DEFAULT '',
  last_run_at timestamptz,
  last_status text,
  last_error text,
  runs integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.awareness_settings TO service_role;
ALTER TABLE public.awareness_settings ENABLE ROW LEVEL SECURITY;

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

REVOKE EXECUTE ON FUNCTION public.is_supermarket_manager() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_supermarket_manager() TO authenticated, service_role;

GRANT SELECT ON public.supermarket_products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supermarket_products TO authenticated;
GRANT ALL ON public.supermarket_products TO service_role;
GRANT SELECT, UPDATE ON public.supermarket_orders TO authenticated;
GRANT ALL ON public.supermarket_orders TO service_role;

DROP POLICY "Active supermarket products are public" ON public.supermarket_products;
CREATE POLICY "Active supermarket products are public"
  ON public.supermarket_products FOR SELECT
  USING (active);
CREATE POLICY "Manager can read all supermarket products"
  ON public.supermarket_products FOR SELECT
  TO authenticated
  USING (public.is_supermarket_manager());

ALTER TABLE public.awareness_settings ADD COLUMN IF NOT EXISTS style text NOT NULL DEFAULT 'mixed';
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE TABLE public.engine_access_passwords (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  access_id uuid REFERENCES public.engine_access(id) ON DELETE SET NULL,
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  email text NOT NULL,
  password text NOT NULL,
  label text NOT NULL DEFAULT 'issued',
  issued_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX engine_access_passwords_partner_idx ON public.engine_access_passwords (partner_id, created_at DESC);

GRANT SELECT ON public.engine_access_passwords TO authenticated;
GRANT ALL ON public.engine_access_passwords TO service_role;

ALTER TABLE public.engine_access_passwords ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view issued passwords"
ON public.engine_access_passwords
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

UPDATE public.engine_access SET auth_user_id = 'ce98a769-da20-4f95-82a0-1c0dcc843903' WHERE lower(email) = 'agrigatefms@gmail.com';

CREATE TABLE public.affiliate_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  name text NOT NULL,
  network text NOT NULL DEFAULT 'direct',
  destination_url text NOT NULL,
  subid_param text NOT NULL DEFAULT 'sid',
  commission text NOT NULL DEFAULT '',
  cookie_days integer NOT NULL DEFAULT 30,
  payout_method text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'saas',
  disclosure text NOT NULL DEFAULT 'Affiliate link — we may earn a commission at no extra cost to you.',
  status text NOT NULL DEFAULT 'active',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_programs TO authenticated;
GRANT ALL ON public.affiliate_programs TO service_role;
ALTER TABLE public.affiliate_programs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "programs admin" ON public.affiliate_programs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "programs own partner" ON public.affiliate_programs FOR SELECT TO authenticated
  USING (partner_id IS NOT NULL AND partner_id = public.current_partner_id());

CREATE TABLE public.affiliate_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.affiliate_programs(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  label text NOT NULL,
  destination_override text,
  campaign text NOT NULL DEFAULT '',
  blurb text NOT NULL DEFAULT '',
  show_on_bio boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  clicks integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_links TO authenticated;
GRANT SELECT ON public.affiliate_links TO anon;
GRANT ALL ON public.affiliate_links TO service_role;
ALTER TABLE public.affiliate_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "links admin" ON public.affiliate_links FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "links own partner" ON public.affiliate_links FOR SELECT TO authenticated
  USING (partner_id IS NOT NULL AND partner_id = public.current_partner_id());
CREATE POLICY "links public read active" ON public.affiliate_links FOR SELECT TO anon
  USING (active = true);

CREATE TABLE public.affiliate_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL REFERENCES public.affiliate_links(id) ON DELETE CASCADE,
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'unknown',
  account_ref text NOT NULL DEFAULT '',
  content_id uuid REFERENCES public.content_items(id) ON DELETE SET NULL,
  subid text NOT NULL DEFAULT '',
  referrer text,
  country text,
  user_agent text,
  is_bot boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.affiliate_clicks TO authenticated;
GRANT ALL ON public.affiliate_clicks TO service_role;
ALTER TABLE public.affiliate_clicks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "clicks admin" ON public.affiliate_clicks FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "clicks own partner" ON public.affiliate_clicks FOR SELECT TO authenticated
  USING (partner_id IS NOT NULL AND partner_id = public.current_partner_id());
CREATE INDEX affiliate_clicks_link_idx ON public.affiliate_clicks(link_id, created_at DESC);

CREATE TABLE public.affiliate_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.affiliate_programs(id) ON DELETE SET NULL,
  link_id uuid REFERENCES public.affiliate_links(id) ON DELETE SET NULL,
  subid text NOT NULL DEFAULT '',
  platform text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'pending',
  occurred_on date NOT NULL DEFAULT CURRENT_DATE,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_conversions TO authenticated;
GRANT ALL ON public.affiliate_conversions TO service_role;
ALTER TABLE public.affiliate_conversions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "conversions admin" ON public.affiliate_conversions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "conversions own partner" ON public.affiliate_conversions FOR SELECT TO authenticated
  USING (partner_id IS NOT NULL AND partner_id = public.current_partner_id());

CREATE TABLE public.affiliate_bio_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  handle text NOT NULL UNIQUE,
  title text NOT NULL,
  intro text NOT NULL DEFAULT '',
  platform text NOT NULL DEFAULT '',
  avatar_url text,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_bio_pages TO authenticated;
GRANT SELECT ON public.affiliate_bio_pages TO anon;
GRANT ALL ON public.affiliate_bio_pages TO service_role;
ALTER TABLE public.affiliate_bio_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bio admin" ON public.affiliate_bio_pages FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "bio own partner" ON public.affiliate_bio_pages FOR SELECT TO authenticated
  USING (partner_id IS NOT NULL AND partner_id = public.current_partner_id());
CREATE POLICY "bio public read" ON public.affiliate_bio_pages FOR SELECT TO anon
  USING (published = true);

CREATE TRIGGER affiliate_programs_touch BEFORE UPDATE ON public.affiliate_programs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER affiliate_links_touch BEFORE UPDATE ON public.affiliate_links
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER affiliate_conversions_touch BEFORE UPDATE ON public.affiliate_conversions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER affiliate_bio_pages_touch BEFORE UPDATE ON public.affiliate_bio_pages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.affiliate_programs (name, network, destination_url, subid_param, commission, cookie_days, payout_method, notes) VALUES
 ('HubSpot', 'impact', 'https://www.hubspot.com/partners/affiliates', 'subId1', '30% recurring for 12 months', 180, 'PayPal or bank transfer', 'Longest cookie in the category. Manual approval, usually 2-3 days.'),
 ('Webflow', 'partnerstack', 'https://webflow.com/partners/affiliates', 'sid', '50% recurring', 90, 'PayPal or bank', 'Highest percentage found on PartnerStack.'),
 ('beehiiv', 'partnerstack', 'https://www.beehiiv.com/partners', 'sid', '50% recurring', 60, 'PayPal or bank', 'Newsletter tool, easy self-serve signup.'),
 ('ElevenLabs', 'partnerstack', 'https://elevenlabs.io/affiliate', 'sid', '22% recurring for 12 months', 60, 'PayPal or bank', 'Instant self-serve signup.'),
 ('Pipedrive', 'partnerstack', 'https://www.pipedrive.com/en/affiliate-program', 'sid', '20-30% for 12 months', 90, 'PayPal or bank', 'Tiered rate, 5 USD minimum payout.'),
 ('Semrush', 'impact', 'https://www.semrush.com/lp/affiliate-program/en/', 'subId1', '200 USD per sale, 10 USD per trial', 120, 'PayPal or wire', 'Reported EPC around 72 USD. Comparison content works best.'),
 ('Zendesk', 'partnerstack', 'https://www.zendesk.com/partner/', 'sid', '15% for 12 months', 90, 'Bank, Net 30', '100 USD minimum payout.'),
 ('ClickUp', 'partnerstack', 'https://clickup.com/affiliate', 'sid', '25 USD per signup', 30, 'PayPal or bank', 'Flat fee per free workspace created.'),
 ('Jasper AI', 'awin', 'https://www.jasper.ai/partners', 'clickref', '25% recurring for 12 months', 14, 'PayPal, Wise or bank', 'Short 14-day cookie — needs fast-converting content.');