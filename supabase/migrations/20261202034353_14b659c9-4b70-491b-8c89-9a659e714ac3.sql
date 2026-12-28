CREATE TABLE public.meta_ad_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.store_services(id) ON DELETE SET NULL,
  draft_id uuid REFERENCES public.meta_ads_drafts(id) ON DELETE SET NULL,
  product_title text NOT NULL,
  store_name text NOT NULL,
  destination text NOT NULL,
  image_url text NOT NULL,
  message text NOT NULL,
  headline text NOT NULL,
  description text NOT NULL DEFAULT '',
  budget_ghs numeric(12,2) NOT NULL CHECK (budget_ghs > 0),
  duration_days integer NOT NULL CHECK (duration_days IN (7, 14, 30)),
  country text NOT NULL DEFAULT 'GH',
  age_min integer NOT NULL DEFAULT 18 CHECK (age_min BETWEEN 18 AND 65),
  age_max integer NOT NULL DEFAULT 65 CHECK (age_max BETWEEN 18 AND 65 AND age_max >= age_min),
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_preparation', 'ready', 'active', 'declined', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.meta_ad_requests TO authenticated;
GRANT UPDATE (status, draft_id) ON public.meta_ad_requests TO authenticated;
GRANT ALL ON public.meta_ad_requests TO service_role;
ALTER TABLE public.meta_ad_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clients and administrators read ad requests" ON public.meta_ad_requests FOR SELECT TO authenticated USING ((partner_id = (SELECT public.current_partner_id())) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Clients create their own ad requests" ON public.meta_ad_requests FOR INSERT TO authenticated WITH CHECK (((partner_id = (SELECT public.current_partner_id()) AND created_by = (SELECT auth.uid()) AND status = 'pending' AND draft_id IS NULL) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))));
CREATE POLICY "Administrators update ad requests" ON public.meta_ad_requests FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Clients cancel pending ad requests" ON public.meta_ad_requests FOR UPDATE TO authenticated USING (partner_id = (SELECT public.current_partner_id()) AND created_by = (SELECT auth.uid()) AND status = 'pending' AND draft_id IS NULL) WITH CHECK (partner_id = (SELECT public.current_partner_id()) AND created_by = (SELECT auth.uid()) AND status = 'cancelled' AND draft_id IS NULL);
CREATE INDEX meta_ad_requests_partner_idx ON public.meta_ad_requests(partner_id, created_at DESC);
CREATE INDEX meta_ad_requests_status_idx ON public.meta_ad_requests(status, created_at DESC);
CREATE INDEX meta_ad_requests_draft_idx ON public.meta_ad_requests(draft_id) WHERE draft_id IS NOT NULL;
CREATE TRIGGER meta_ad_requests_updated BEFORE UPDATE ON public.meta_ad_requests FOR EACH ROW EXECUTE FUNCTION public.meta_ads_touch_updated_at();
CREATE OR REPLACE FUNCTION public.trg_notify_meta_ad_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.notify_admins('New Meta ad request', NEW.product_title || ' — GHS ' || NEW.budget_ghs, '/admin/ads');
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    PERFORM public.notify_partner(NEW.partner_id, 'Meta ad request updated', NEW.product_title || ' is now ' || replace(NEW.status, '_', ' ') || '.', '/os?m=marketing');
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_meta_ad_request_insert AFTER INSERT ON public.meta_ad_requests FOR EACH ROW EXECUTE FUNCTION public.trg_notify_meta_ad_request();
CREATE TRIGGER notify_meta_ad_request_update AFTER UPDATE ON public.meta_ad_requests FOR EACH ROW EXECUTE FUNCTION public.trg_notify_meta_ad_request();