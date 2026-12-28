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