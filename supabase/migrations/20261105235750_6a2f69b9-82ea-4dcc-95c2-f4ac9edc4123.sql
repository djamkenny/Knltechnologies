REVOKE EXECUTE ON FUNCTION public.has_studio_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_studio_access(uuid) TO authenticated, service_role;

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

CREATE TABLE public.business_profiles (
  partner_id uuid PRIMARY KEY REFERENCES public.partners(id) ON DELETE CASCADE,
  business_type text NOT NULL DEFAULT 'Clothing & Fashion',
  stage text NOT NULL DEFAULT 'starting',
  location text NOT NULL DEFAULT 'Accra, Ghana',
  steps jsonb NOT NULL DEFAULT '{}'::jsonb,
  completed_steps int[] NOT NULL DEFAULT '{}',
  plan_started_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_profiles TO authenticated;
GRANT ALL ON public.business_profiles TO service_role;
ALTER TABLE public.business_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own business profile" ON public.business_profiles FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER business_profiles_touch BEFORE UPDATE ON public.business_profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.business_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  title text NOT NULL,
  detail text,
  module text NOT NULL DEFAULT 'setup',
  priority text NOT NULL DEFAULT 'medium',
  week int NOT NULL DEFAULT 1,
  done boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'plan',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX business_tasks_partner_idx ON public.business_tasks(partner_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_tasks TO authenticated;
GRANT ALL ON public.business_tasks TO service_role;
ALTER TABLE public.business_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own business tasks" ON public.business_tasks FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.agent_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  role text NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agent_messages_partner_idx ON public.agent_messages(partner_id, created_at);
GRANT SELECT, INSERT, DELETE ON public.agent_messages TO authenticated;
GRANT ALL ON public.agent_messages TO service_role;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own agent messages" ON public.agent_messages FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.os_brand_characters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.os_brand_characters TO authenticated;
GRANT ALL ON public.os_brand_characters TO service_role;
ALTER TABLE public.os_brand_characters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own characters" ON public.os_brand_characters FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.os_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'text',
  content_type text NOT NULL DEFAULT 'text_post',
  character_id uuid,
  product text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  price text NOT NULL DEFAULT '',
  style text NOT NULL DEFAULT '',
  length text NOT NULL DEFAULT '',
  background text NOT NULL DEFAULT '',
  caption text,
  image_url text,
  video_url text,
  video_job text,
  status text NOT NULL DEFAULT 'generating',
  error text,
  scheduled_for timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.os_content TO authenticated;
GRANT ALL ON public.os_content TO service_role;
ALTER TABLE public.os_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own content" ON public.os_content FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));
CREATE INDEX os_content_partner_idx ON public.os_content(partner_id, created_at DESC);

ALTER TABLE public.seller_applications
  ADD COLUMN IF NOT EXISTS wants_store boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS store_plan text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS industry text NOT NULL DEFAULT '';
ALTER TABLE public.business_profiles
  ADD COLUMN IF NOT EXISTS industry text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS account jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS documents jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS doc_analysis text NOT NULL DEFAULT '';
COMMENT ON COLUMN public.business_profiles.steps IS 'DEPRECATED: replaced by account/industry/stage/documents setup';
COMMENT ON COLUMN public.business_profiles.completed_steps IS 'DEPRECATED: progress now derived from new setup fields';

CREATE TABLE public.business_module_preferences (partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE, module_id text NOT NULL, enabled boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(partner_id,module_id), CONSTRAINT business_module_id CHECK (module_id IN ('agent','social','marketing','content','leads','finance','products','orders','assistants','reports','store')));
GRANT SELECT ON public.business_module_preferences TO authenticated;
GRANT ALL ON public.business_module_preferences TO service_role;
ALTER TABLE public.business_module_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY module_preferences_read ON public.business_module_preferences FOR SELECT TO authenticated USING (partner_id=public.current_partner_id() OR public.has_role(auth.uid(),'admin'));
COMMENT ON TABLE public.business_module_preferences IS 'Account selections only; eligibility and store approval are resolved independently by authenticated server actions. Writes are server-only.';
INSERT INTO public.business_module_preferences(partner_id,module_id,enabled) SELECT p.id, 'store', EXISTS(SELECT 1 FROM public.profiles pr JOIN public.storefronts s ON s.user_id=pr.id WHERE pr.partner_id=p.id AND NOT EXISTS(SELECT 1 FROM public.seller_applications a WHERE (a.user_id=pr.id OR lower(a.email)=lower(pr.email)) AND a.status IN ('pending','declined'))) FROM public.partners p;

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications(user_id, created_at DESC);
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own read" ON public.notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own update" ON public.notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own delete" ON public.notifications FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.notify_admins(_title text, _body text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications(user_id, title, body, link)
  SELECT DISTINCT user_id, _title, _body, _link FROM public.user_roles WHERE role = 'admin';
$$;
CREATE OR REPLACE FUNCTION public.notify_partner(_partner uuid, _title text, _body text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications(user_id, title, body, link)
  SELECT id, _title, _body, _link FROM public.profiles WHERE partner_id = _partner;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_admins(text,text,text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_partner(uuid,text,text,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trg_notify_seller_app() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM public.notify_admins('New seller application', NEW.business_name || ' — ' || NEW.full_name, '/admin/sellers'); RETURN NEW; END $$;
CREATE TRIGGER notify_seller_app AFTER INSERT ON public.seller_applications FOR EACH ROW EXECUTE FUNCTION public.trg_notify_seller_app();

CREATE OR REPLACE FUNCTION public.trg_notify_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM public.notify_admins('New Home & Style order', NEW.customer_name || ' · ' || NEW.currency || ' ' || NEW.total, '/os?m=orders'); RETURN NEW; END $$;
CREATE TRIGGER notify_order AFTER INSERT ON public.supermarket_orders FOR EACH ROW EXECUTE FUNCTION public.trg_notify_order();

CREATE OR REPLACE FUNCTION public.trg_notify_service_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.notify_admins('New service request', NEW.title, '/admin/services');
  ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.partner_id IS NOT NULL THEN
    PERFORM public.notify_partner(NEW.partner_id, 'Service request updated', NEW.title || ' is now ' || replace(NEW.status,'_',' '), '/account');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER notify_service_request AFTER INSERT OR UPDATE ON public.service_requests FOR EACH ROW EXECUTE FUNCTION public.trg_notify_service_request();

CREATE OR REPLACE FUNCTION public.trg_notify_lead() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.partner_id IS NOT NULL THEN
    PERFORM public.notify_partner(NEW.partner_id, 'New lead', coalesce(NEW.contact_name, NEW.email, 'A new contact'), '/os?m=leads');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER notify_lead AFTER INSERT ON public.leads FOR EACH ROW EXECUTE FUNCTION public.trg_notify_lead();

CREATE TABLE public.module_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  module_id text NOT NULL,
  requested_by uuid,
  note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  UNIQUE (partner_id, module_id)
);
GRANT SELECT ON public.module_requests TO authenticated;
GRANT ALL ON public.module_requests TO service_role;
ALTER TABLE public.module_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read" ON public.module_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.trg_notify_module_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pname text;
BEGIN
  SELECT name INTO pname FROM public.partners WHERE id = NEW.partner_id;
  IF NEW.status = 'pending' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'pending') THEN
    PERFORM public.notify_admins('Tool request: ' || NEW.module_id, coalesce(pname,'A client') || ' wants to activate ' || NEW.module_id, '/admin/requests');
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    PERFORM public.notify_partner(NEW.partner_id, 'Tool request ' || NEW.status, 'Your request for ' || NEW.module_id || ' was ' || NEW.status || '.', '/account');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER notify_module_request AFTER INSERT OR UPDATE ON public.module_requests FOR EACH ROW EXECUTE FUNCTION public.trg_notify_module_request();

ALTER TABLE public.storefronts ADD COLUMN IF NOT EXISTS mall_category text, ADD COLUMN IF NOT EXISTS opening_hours text;
ALTER TABLE public.store_services ADD COLUMN IF NOT EXISTS sizes text[] NOT NULL DEFAULT '{}', ADD COLUMN IF NOT EXISTS colours text[] NOT NULL DEFAULT '{}', ADD COLUMN IF NOT EXISTS made_to_order boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS available_today boolean NOT NULL DEFAULT true;