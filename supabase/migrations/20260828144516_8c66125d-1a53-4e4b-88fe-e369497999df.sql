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