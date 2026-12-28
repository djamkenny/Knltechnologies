CREATE TABLE public.contact_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  store_id uuid NOT NULL REFERENCES public.storefronts(id) ON DELETE CASCADE,
  service_id uuid REFERENCES public.store_services(id) ON DELETE SET NULL,
  channel text NOT NULL DEFAULT 'whatsapp',
  referrer text
);

CREATE INDEX contact_clicks_store_idx ON public.contact_clicks (store_id, created_at DESC);

GRANT SELECT, INSERT ON public.contact_clicks TO authenticated;
GRANT INSERT ON public.contact_clicks TO anon;
GRANT ALL ON public.contact_clicks TO service_role;

ALTER TABLE public.contact_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can record a contact click"
  ON public.contact_clicks FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Owners and admins can read contact clicks"
  ON public.contact_clicks FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.storefronts s
      WHERE s.id = contact_clicks.store_id AND s.user_id = auth.uid()
    )
  );