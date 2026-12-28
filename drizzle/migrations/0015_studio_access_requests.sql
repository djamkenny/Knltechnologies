CREATE TABLE public.studio_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  use_case text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
GRANT INSERT ON public.studio_access_requests TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.studio_access_requests TO authenticated;
GRANT ALL ON public.studio_access_requests TO service_role;
ALTER TABLE public.studio_access_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can request studio access" ON public.studio_access_requests FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending' AND length(name) BETWEEN 1 AND 120 AND length(email) BETWEEN 3 AND 200);
CREATE POLICY "Admins manage studio requests" ON public.studio_access_requests FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.trg_notify_studio_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.notify_admins('New KNL Studio request', NEW.name || ' (' || NEW.email || ') wants to try Studio', '/admin/studio-testers');
  RETURN NEW;
END $$;
CREATE TRIGGER studio_request_notify AFTER INSERT ON public.studio_access_requests
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_studio_request();