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