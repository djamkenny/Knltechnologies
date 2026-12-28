DROP POLICY IF EXISTS "Anyone can record a contact click" ON public.contact_clicks;
CREATE POLICY "Anyone can record a contact click" ON public.contact_clicks
FOR INSERT TO anon, authenticated
WITH CHECK (store_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.storefronts s WHERE s.id = store_id));