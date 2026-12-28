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

ALTER TABLE public.client_team ADD COLUMN IF NOT EXISTS user_id uuid, ADD COLUMN IF NOT EXISTS invited_at timestamptz, ADD COLUMN IF NOT EXISTS joined_at timestamptz, ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
CREATE INDEX IF NOT EXISTS client_team_email_idx ON public.client_team (lower(email));
CREATE TABLE public.team_task_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.client_project_tasks(id) ON DELETE SET NULL,
  actor_name text NOT NULL,
  action text NOT NULL,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.team_task_activity (created_at DESC);
GRANT SELECT ON public.team_task_activity TO authenticated;
GRANT ALL ON public.team_task_activity TO service_role;
ALTER TABLE public.team_task_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read team activity" ON public.team_task_activity FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
ALTER PUBLICATION supabase_realtime ADD TABLE public.team_task_activity;
ALTER PUBLICATION supabase_realtime ADD TABLE public.client_project_tasks;

CREATE TABLE public.team_task_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.client_project_tasks(id) ON DELETE CASCADE,
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'material',
  uploaded_by_name text NOT NULL,
  is_admin boolean NOT NULL DEFAULT false,
  storage_path text,
  link_url text,
  file_name text,
  mime_type text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.team_task_files (task_id);
GRANT SELECT ON public.team_task_files TO authenticated;
GRANT ALL ON public.team_task_files TO service_role;
ALTER TABLE public.team_task_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read task files" ON public.team_task_files FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.team_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  worker_name text NOT NULL,
  work_date date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  active_seconds integer NOT NULL DEFAULT 0,
  stopped_by_admin boolean NOT NULL DEFAULT false,
  idle_alerted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.team_shifts (user_id, work_date);
GRANT SELECT ON public.team_shifts TO authenticated;
GRANT ALL ON public.team_shifts TO service_role;
ALTER TABLE public.team_shifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read shifts" ON public.team_shifts FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "workers read own shifts" ON public.team_shifts FOR SELECT TO authenticated USING (user_id = auth.uid());

ALTER TABLE public.client_team ADD COLUMN IF NOT EXISTS hours_paused boolean NOT NULL DEFAULT false;
ALTER PUBLICATION supabase_realtime ADD TABLE public.team_shifts;

ALTER TABLE public.client_project_tasks ADD COLUMN IF NOT EXISTS review_note text;

CREATE TABLE public.team_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  worker_name text NOT NULL DEFAULT '',
  period_start date NOT NULL,
  period_end date NOT NULL,
  hours numeric NOT NULL DEFAULT 0,
  amount_ghs numeric NOT NULL DEFAULT 0,
  method text NOT NULL DEFAULT 'mtn_momo',
  reference text,
  note text,
  paid_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, period_start)
);
GRANT SELECT ON public.team_payouts TO authenticated;
GRANT ALL ON public.team_payouts TO service_role;
ALTER TABLE public.team_payouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage payouts" ON public.team_payouts FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Workers see own payouts" ON public.team_payouts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE public.worker_profiles (
 user_id uuid PRIMARY KEY,
 full_name text NOT NULL,
 phone text NOT NULL,
 location text NOT NULL,
 emergency_name text NOT NULL DEFAULT '',
 emergency_phone text NOT NULL DEFAULT '',
 skills text NOT NULL DEFAULT '',
 availability text NOT NULL DEFAULT '',
 payment_method text NOT NULL CHECK (payment_method IN ('mtn_momo','telecel_cash','airteltigo_money','bank','cash')),
 account_name text NOT NULL DEFAULT '',
 account_number text NOT NULL DEFAULT '',
 bank_name text NOT NULL DEFAULT '',
 bank_branch text NOT NULL DEFAULT '',
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.worker_profiles TO authenticated;
GRANT ALL ON public.worker_profiles TO service_role;
ALTER TABLE public.worker_profiles ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.is_linked_worker(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.client_team WHERE user_id = _user_id); $$;
REVOKE ALL ON FUNCTION public.is_linked_worker(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_linked_worker(uuid) TO authenticated, service_role;
CREATE POLICY "Workers read own profile" ON public.worker_profiles FOR SELECT TO authenticated USING (user_id = auth.uid() AND public.is_linked_worker(auth.uid()));
CREATE POLICY "Workers create own profile" ON public.worker_profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_linked_worker(auth.uid()));
CREATE POLICY "Workers update own profile" ON public.worker_profiles FOR UPDATE TO authenticated USING (user_id = auth.uid() AND public.is_linked_worker(auth.uid())) WITH CHECK (user_id = auth.uid() AND public.is_linked_worker(auth.uid()));
CREATE POLICY "Admins read worker profiles" ON public.worker_profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
ALTER TABLE public.team_payouts ADD COLUMN payment_destination jsonb;
COMMENT ON COLUMN public.team_payouts.payment_destination IS 'Worker payment preference snapshot when payment is recorded; does not initiate a transfer.';