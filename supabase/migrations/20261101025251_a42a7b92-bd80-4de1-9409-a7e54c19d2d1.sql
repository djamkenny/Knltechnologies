ALTER TABLE public.prospects
  ADD COLUMN IF NOT EXISTS engagement_type text NOT NULL DEFAULT 'baseline',
  ADD COLUMN IF NOT EXISTS service_interest text;

CREATE TABLE IF NOT EXISTS public.engine_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  email text NOT NULL,
  contact_name text,
  role text NOT NULL DEFAULT 'partner_operator',
  status text NOT NULL DEFAULT 'pending',
  auth_user_id uuid,
  invited_at timestamptz,
  activated_at timestamptz,
  notes text,
  UNIQUE (partner_id, email)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.engine_access TO authenticated;
GRANT ALL ON public.engine_access TO service_role;

ALTER TABLE public.engine_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read engine access"
  ON public.engine_access FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can add engine access"
  ON public.engine_access FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update engine access"
  ON public.engine_access FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove engine access"
  ON public.engine_access FOR DELETE TO authenticated USING (true);

CREATE TRIGGER engine_access_touch_updated_at
  BEFORE UPDATE ON public.engine_access
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  title text NOT NULL,
  channel text NOT NULL DEFAULT 'blog',
  format text NOT NULL DEFAULT 'post',
  topic text,
  brief text,
  body text,
  status text NOT NULL DEFAULT 'idea',
  owner text,
  scheduled_for date,
  published_at timestamptz,
  tags text[] NOT NULL DEFAULT '{}'
);
GRANT SELECT ON public.content_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_items TO authenticated;
GRANT ALL ON public.content_items TO service_role;
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Content is readable by dashboard visitors" ON public.content_items FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add content" ON public.content_items FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update content" ON public.content_items FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove content" ON public.content_items FOR DELETE TO authenticated USING (true);
CREATE TRIGGER content_items_touch_updated_at BEFORE UPDATE ON public.content_items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.payment_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Scheduled payment',
  kind text NOT NULL DEFAULT 'equity_settlement',
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  due_date date,
  cadence text NOT NULL DEFAULT 'one_time',
  method text,
  status text NOT NULL DEFAULT 'scheduled',
  paid_at timestamptz,
  notes text
);
GRANT SELECT ON public.payment_schedules TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_schedules TO authenticated;
GRANT ALL ON public.payment_schedules TO service_role;
ALTER TABLE public.payment_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Payment schedules are readable by dashboard visitors" ON public.payment_schedules FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add payment schedules" ON public.payment_schedules FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update payment schedules" ON public.payment_schedules FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove payment schedules" ON public.payment_schedules FOR DELETE TO authenticated USING (true);
CREATE TRIGGER payment_schedules_touch_updated_at BEFORE UPDATE ON public.payment_schedules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  requester_email text,
  requester_name text,
  service text NOT NULL DEFAULT 'website',
  title text NOT NULL,
  details text,
  budget numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  urgency text NOT NULL DEFAULT 'normal',
  status text NOT NULL DEFAULT 'requested',
  engagement_id uuid REFERENCES public.service_engagements(id) ON DELETE SET NULL,
  notes text
);
GRANT SELECT ON public.service_requests TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_requests TO authenticated;
GRANT ALL ON public.service_requests TO service_role;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service requests are readable by dashboard visitors" ON public.service_requests FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated users can add service requests" ON public.service_requests FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update service requests" ON public.service_requests FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove service requests" ON public.service_requests FOR DELETE TO authenticated USING (true);
CREATE TRIGGER service_requests_touch_updated_at BEFORE UPDATE ON public.service_requests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'partner_operator', 'partner_viewer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  email text,
  full_name text,
  job_title text,
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can create their own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE TRIGGER profiles_touch_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.current_partner_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT partner_id FROM public.profiles WHERE id = auth.uid()
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_partner_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_partner_id() TO authenticated, service_role;

ALTER TABLE public.content_items
  ADD COLUMN IF NOT EXISTS spec jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS automation_status text NOT NULL DEFAULT 'not_sent',
  ADD COLUMN IF NOT EXISTS dispatched_at timestamptz,
  ADD COLUMN IF NOT EXISTS automation_error text,
  ADD COLUMN IF NOT EXISTS automation_run_id text;

CREATE TABLE public.content_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  content_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  stage text NOT NULL,
  level text NOT NULL DEFAULT 'info',
  message text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX content_events_content_id_created_at_idx ON public.content_events (content_id, created_at DESC);

GRANT SELECT ON public.content_events TO authenticated;
GRANT ALL ON public.content_events TO service_role;

ALTER TABLE public.content_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all content events"
ON public.content_events FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Partner users can view their content events"
ON public.content_events FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.content_items ci
  WHERE ci.id = content_events.content_id
    AND ci.partner_id IS NOT NULL
    AND ci.partner_id = public.current_partner_id()
));

ALTER TABLE public.content_items ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone;

CREATE TABLE public.storefronts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  handle text NOT NULL UNIQUE,
  display_name text NOT NULL,
  tagline text,
  bio text,
  avatar_url text,
  background_url text,
  music_url text,
  accent text NOT NULL DEFAULT 'aurora',
  location text,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.storefronts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.storefronts TO authenticated;
GRANT ALL ON public.storefronts TO service_role;

ALTER TABLE public.storefronts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published stores are viewable by everyone"
  ON public.storefronts FOR SELECT
  USING (published = true);

CREATE POLICY "Owners can view their own store"
  ON public.storefronts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Owners can create their own store"
  ON public.storefronts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owners can update their own store"
  ON public.storefronts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owners can delete their own store"
  ON public.storefronts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TRIGGER storefronts_touch_updated_at
  BEFORE UPDATE ON public.storefronts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.store_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.storefronts(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  price numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  delivery_time text,
  image_url text,
  tags text[] NOT NULL DEFAULT '{}',
  sort integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.store_services TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_services TO authenticated;
GRANT ALL ON public.store_services TO service_role;

ALTER TABLE public.store_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active services of published stores are viewable by everyone"
  ON public.store_services FOR SELECT
  USING (
    active = true AND EXISTS (
      SELECT 1 FROM public.storefronts s
      WHERE s.id = store_id AND s.published = true
    )
  );

CREATE POLICY "Owners can view their own services"
  ON public.store_services FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()));

CREATE POLICY "Owners can create their own services"
  ON public.store_services FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()));

CREATE POLICY "Owners can update their own services"
  ON public.store_services FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()));

CREATE POLICY "Owners can delete their own services"
  ON public.store_services FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id AND s.user_id = auth.uid()));

CREATE INDEX store_services_store_id_idx ON public.store_services(store_id);

CREATE TRIGGER store_services_touch_updated_at
  BEFORE UPDATE ON public.store_services
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();