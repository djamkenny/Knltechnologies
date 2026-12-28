CREATE TABLE public.voice_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  contact_name text NOT NULL,
  phone text NOT NULL,
  purpose text NOT NULL,
  notes text,
  vapi_call_id text,
  status text NOT NULL DEFAULT 'queued',
  summary text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.voice_calls TO authenticated;
GRANT ALL ON public.voice_calls TO service_role;
ALTER TABLE public.voice_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read voice calls" ON public.voice_calls FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')));