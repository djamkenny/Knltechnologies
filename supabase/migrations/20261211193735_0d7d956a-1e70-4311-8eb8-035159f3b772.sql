CREATE TABLE public.hr_agencies (partner_id uuid PRIMARY KEY, owner_user_id uuid NOT NULL, active boolean NOT NULL DEFAULT true, created_by uuid, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.hr_agencies TO authenticated;
GRANT ALL ON public.hr_agencies TO service_role;
ALTER TABLE public.hr_agencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner or admin reads agency" ON public.hr_agencies FOR SELECT TO authenticated USING (owner_user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
INSERT INTO public.hr_agencies (partner_id, owner_user_id) SELECT p.partner_id, p.id FROM public.profiles p WHERE p.partner_id = '820fcbfe-02ab-4258-9070-ae5e36d5c337' LIMIT 1;