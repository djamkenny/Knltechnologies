CREATE TABLE public.client_projects (
  partner_id uuid PRIMARY KEY REFERENCES public.partners(id) ON DELETE CASCADE,
  stage text NOT NULL DEFAULT 'onboarding',
  goals text NOT NULL DEFAULT '',
  audience text NOT NULL DEFAULT '',
  kpis text NOT NULL DEFAULT '',
  assets_link text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.client_team (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text,
  role text NOT NULL DEFAULT 'account_lead',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.client_project_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'content',
  status text NOT NULL DEFAULT 'backlog',
  priority text NOT NULL DEFAULT 'medium',
  assignee text,
  due_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.client_project_tasks(partner_id);
CREATE INDEX ON public.client_team(partner_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_projects, public.client_team, public.client_project_tasks TO authenticated;
GRANT ALL ON public.client_projects, public.client_team, public.client_project_tasks TO service_role;
ALTER TABLE public.client_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_team ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_project_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage client_projects" ON public.client_projects FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage client_team" ON public.client_team FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage client_project_tasks" ON public.client_project_tasks FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));