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