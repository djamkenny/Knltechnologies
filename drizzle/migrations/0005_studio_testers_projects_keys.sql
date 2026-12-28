CREATE TABLE public.studio_members (
  user_id uuid PRIMARY KEY,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'invited',
  invited_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.studio_members TO authenticated;
GRANT ALL ON public.studio_members TO service_role;
ALTER TABLE public.studio_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own row, admins all" ON public.studio_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.has_studio_access(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin')
    OR EXISTS (SELECT 1 FROM public.studio_members WHERE user_id = _user_id AND status IN ('invited','active'))
$$;

CREATE TABLE public.studio_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  title text NOT NULL DEFAULT 'Untitled production',
  target_minutes integer NOT NULL DEFAULT 1,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX studio_projects_owner_idx ON public.studio_projects(owner_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_projects TO authenticated;
GRANT ALL ON public.studio_projects TO service_role;
ALTER TABLE public.studio_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage studio projects" ON public.studio_projects FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.has_studio_access(auth.uid()))
  WITH CHECK (owner_id = auth.uid() AND public.has_studio_access(auth.uid()));
CREATE POLICY "Admins read studio projects" ON public.studio_projects FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.studio_provider_keys (
  owner_id uuid NOT NULL,
  provider text NOT NULL,
  ciphertext text NOT NULL,
  last4 text NOT NULL,
  verified_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, provider)
);
GRANT ALL ON public.studio_provider_keys TO service_role;
ALTER TABLE public.studio_provider_keys ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.studio_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  kind text NOT NULL,
  provider text NOT NULL,
  status text NOT NULL,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX studio_usage_owner_idx ON public.studio_usage(owner_id, created_at DESC);
GRANT SELECT ON public.studio_usage TO authenticated;
GRANT ALL ON public.studio_usage TO service_role;
ALTER TABLE public.studio_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usage readable by owner or admin" ON public.studio_usage FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER studio_projects_touch BEFORE UPDATE ON public.studio_projects FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER studio_members_touch BEFORE UPDATE ON public.studio_members FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();