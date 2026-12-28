ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS owner_user_id uuid,
  ADD COLUMN IF NOT EXISTS store_id uuid REFERENCES public.storefronts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS listing_id uuid REFERENCES public.store_services(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS leads_owner_user_id_idx ON public.leads(owner_user_id);
CREATE INDEX IF NOT EXISTS leads_store_id_idx ON public.leads(store_id);

CREATE POLICY "Sellers can view requests for their storefront"
ON public.leads
FOR SELECT
TO authenticated
USING (owner_user_id = auth.uid());