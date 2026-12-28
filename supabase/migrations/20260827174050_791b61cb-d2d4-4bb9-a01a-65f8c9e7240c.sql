ALTER TABLE public.prospects
  ADD COLUMN IF NOT EXISTS engagement_type text NOT NULL DEFAULT 'baseline',
  ADD COLUMN IF NOT EXISTS service_interest text;

CREATE TABLE IF NOT EXISTS public.engine_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  email text NOT NULL,
  contact_name text,
  role text NOT NULL DEFAULT 'partner_operator',
  status text NOT NULL DEFAULT 'pending',
  auth_user_id uuid,
  invited_at timestamptz,
  activated_at timestamptz,
  notes text,
  UNIQUE (partner_id, email)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.engine_access TO authenticated;
GRANT ALL ON public.engine_access TO service_role;

ALTER TABLE public.engine_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read engine access"
  ON public.engine_access FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can add engine access"
  ON public.engine_access FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update engine access"
  ON public.engine_access FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can remove engine access"
  ON public.engine_access FOR DELETE TO authenticated USING (true);

CREATE TRIGGER engine_access_touch_updated_at
  BEFORE UPDATE ON public.engine_access
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();