CREATE TABLE public.creative_direction (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  direction jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.creative_direction TO authenticated;
GRANT ALL ON public.creative_direction TO service_role;
ALTER TABLE public.creative_direction ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage creative direction" ON public.creative_direction
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER creative_direction_touch BEFORE UPDATE ON public.creative_direction
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();