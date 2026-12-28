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