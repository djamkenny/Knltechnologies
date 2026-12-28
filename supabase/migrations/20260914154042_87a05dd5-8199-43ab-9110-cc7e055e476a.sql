CREATE TABLE public.engine_access_passwords (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  access_id uuid REFERENCES public.engine_access(id) ON DELETE SET NULL,
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  email text NOT NULL,
  password text NOT NULL,
  label text NOT NULL DEFAULT 'issued',
  issued_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX engine_access_passwords_partner_idx ON public.engine_access_passwords (partner_id, created_at DESC);

GRANT SELECT ON public.engine_access_passwords TO authenticated;
GRANT ALL ON public.engine_access_passwords TO service_role;

ALTER TABLE public.engine_access_passwords ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view issued passwords"
ON public.engine_access_passwords
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));