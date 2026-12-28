CREATE TABLE public.brand_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL UNIQUE REFERENCES public.partners(id) ON DELETE CASCADE,
  brand_name text NOT NULL DEFAULT '',
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  industry text NOT NULL DEFAULT '',
  audience text NOT NULL DEFAULT '',
  voice text NOT NULL DEFAULT '',
  tone text NOT NULL DEFAULT 'professional',
  value_props text NOT NULL DEFAULT '',
  keywords text NOT NULL DEFAULT '',
  hashtags text NOT NULL DEFAULT '',
  banned_words text NOT NULL DEFAULT '',
  default_cta text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  handles jsonb NOT NULL DEFAULT '{}'::jsonb,
  emoji_use text NOT NULL DEFAULT 'light',
  language text NOT NULL DEFAULT 'English',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.brand_profiles TO authenticated;
GRANT ALL ON public.brand_profiles TO service_role;
ALTER TABLE public.brand_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "brand read own" ON public.brand_profiles FOR SELECT TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "brand insert own" ON public.brand_profiles FOR INSERT TO authenticated
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "brand update own" ON public.brand_profiles FOR UPDATE TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "brand delete admin" ON public.brand_profiles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER brand_profiles_touch_updated_at BEFORE UPDATE ON public.brand_profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.content_credits (
  partner_id uuid PRIMARY KEY REFERENCES public.partners(id) ON DELETE CASCADE,
  free_allowance integer NOT NULL DEFAULT 10,
  free_used integer NOT NULL DEFAULT 0,
  credits_balance integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.content_credits TO authenticated;
GRANT ALL ON public.content_credits TO service_role;
ALTER TABLE public.content_credits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "credits read own" ON public.content_credits FOR SELECT TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER content_credits_touch_updated_at BEFORE UPDATE ON public.content_credits
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.credit_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  pack text NOT NULL,
  credits integer NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  status text NOT NULL DEFAULT 'requested',
  reference text,
  notes text,
  requested_by uuid,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.credit_orders TO authenticated;
GRANT ALL ON public.credit_orders TO service_role;
ALTER TABLE public.credit_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "credit orders read own" ON public.credit_orders FOR SELECT TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER credit_orders_touch_updated_at BEFORE UPDATE ON public.credit_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();