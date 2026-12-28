REVOKE ALL ON FUNCTION public.trg_notify_meta_ad_request() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.trg_notify_meta_ad_request() TO service_role;
CREATE INDEX meta_ad_requests_created_by_idx ON public.meta_ad_requests(created_by);
CREATE INDEX meta_ad_requests_listing_idx ON public.meta_ad_requests(listing_id) WHERE listing_id IS NOT NULL;
DROP POLICY "Administrators update ad requests" ON public.meta_ad_requests;
DROP POLICY "Clients cancel pending ad requests" ON public.meta_ad_requests;
CREATE POLICY "Clients and administrators update ad requests" ON public.meta_ad_requests FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')) OR (partner_id = (SELECT public.current_partner_id()) AND created_by = (SELECT auth.uid()) AND status = 'pending' AND draft_id IS NULL)) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')) OR (partner_id = (SELECT public.current_partner_id()) AND created_by = (SELECT auth.uid()) AND status = 'cancelled' AND draft_id IS NULL));