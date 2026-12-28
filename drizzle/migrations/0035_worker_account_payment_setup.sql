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
REVOKE ALL ON FUNCTION public.is_linked_worker(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_linked_worker(uuid) TO authenticated, service_role;
CREATE POLICY "Workers read own profile" ON public.worker_profiles FOR SELECT TO authenticated USING (user_id = auth.uid() AND public.is_linked_worker(auth.uid()));
CREATE POLICY "Workers create own profile" ON public.worker_profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_linked_worker(auth.uid()));
CREATE POLICY "Workers update own profile" ON public.worker_profiles FOR UPDATE TO authenticated USING (user_id = auth.uid() AND public.is_linked_worker(auth.uid())) WITH CHECK (user_id = auth.uid() AND public.is_linked_worker(auth.uid()));
CREATE POLICY "Admins read worker profiles" ON public.worker_profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
ALTER TABLE public.team_payouts ADD COLUMN payment_destination jsonb;
COMMENT ON COLUMN public.team_payouts.payment_destination IS 'Worker payment preference snapshot when payment is recorded; does not initiate a transfer.';