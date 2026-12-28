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