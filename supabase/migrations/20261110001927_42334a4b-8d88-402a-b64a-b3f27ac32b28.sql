CREATE TABLE public.team_pay_hours (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 work_date date NOT NULL,
 hours numeric(8,2) NOT NULL CHECK (hours > 0 AND hours <= 24),
 reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
 recorded_by uuid NOT NULL REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.team_pay_hours TO authenticated;
GRANT ALL ON public.team_pay_hours TO service_role;
ALTER TABLE public.team_pay_hours ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin reads pay hours" ON public.team_pay_hours FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Worker reads own pay hours" ON public.team_pay_hours FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admin adds pay hours" ON public.team_pay_hours FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') AND recorded_by = auth.uid() AND EXISTS (SELECT 1 FROM public.client_team WHERE client_team.user_id = team_pay_hours.user_id));
CREATE INDEX team_pay_hours_worker_date ON public.team_pay_hours(user_id, work_date);
CREATE TRIGGER team_pay_hours_updated BEFORE UPDATE ON public.team_pay_hours FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();