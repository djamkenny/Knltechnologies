ALTER TABLE public.hr_agencies ADD COLUMN IF NOT EXISTS screening_rules text;
ALTER TABLE public.hr_agencies ADD CONSTRAINT hr_agencies_screening_rules_len CHECK (screening_rules IS NULL OR char_length(screening_rules) <= 6000);

CREATE TABLE public.hr_screening_guides (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  partner_id uuid NOT NULL,
  name text NOT NULL,
  path text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf','text/plain')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 4194304),
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hr_screening_guides_partner_idx ON public.hr_screening_guides(partner_id);
GRANT ALL ON public.hr_screening_guides TO service_role;
ALTER TABLE public.hr_screening_guides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No direct access to screening guides" ON public.hr_screening_guides FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);