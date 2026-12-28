CREATE TABLE public.business_profiles (
  partner_id uuid PRIMARY KEY REFERENCES public.partners(id) ON DELETE CASCADE,
  business_type text NOT NULL DEFAULT 'Clothing & Fashion',
  stage text NOT NULL DEFAULT 'starting',
  location text NOT NULL DEFAULT 'Accra, Ghana',
  steps jsonb NOT NULL DEFAULT '{}'::jsonb,
  completed_steps int[] NOT NULL DEFAULT '{}',
  plan_started_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_profiles TO authenticated;
GRANT ALL ON public.business_profiles TO service_role;
ALTER TABLE public.business_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own business profile" ON public.business_profiles FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER business_profiles_touch BEFORE UPDATE ON public.business_profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.business_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  title text NOT NULL,
  detail text,
  module text NOT NULL DEFAULT 'setup',
  priority text NOT NULL DEFAULT 'medium',
  week int NOT NULL DEFAULT 1,
  done boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'plan',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX business_tasks_partner_idx ON public.business_tasks(partner_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_tasks TO authenticated;
GRANT ALL ON public.business_tasks TO service_role;
ALTER TABLE public.business_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own business tasks" ON public.business_tasks FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.agent_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  role text NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agent_messages_partner_idx ON public.agent_messages(partner_id, created_at);
GRANT SELECT, INSERT, DELETE ON public.agent_messages TO authenticated;
GRANT ALL ON public.agent_messages TO service_role;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own agent messages" ON public.agent_messages FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(),'admin'));