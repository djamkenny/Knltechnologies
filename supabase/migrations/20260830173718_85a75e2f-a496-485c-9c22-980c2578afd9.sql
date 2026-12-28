CREATE TABLE public.social_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  platform text NOT NULL,
  account_label text NOT NULL,
  handle text,
  target_ref text,
  publish_mode text NOT NULL DEFAULT 'engine',
  webhook_url text,
  status text NOT NULL DEFAULT 'connected',
  last_error text,
  last_published_at timestamptz,
  created_by uuid
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_channels TO authenticated;
GRANT ALL ON public.social_channels TO service_role;
ALTER TABLE public.social_channels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Account members manage their social channels"
  ON public.social_channels FOR ALL TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER social_channels_touch_updated_at
  BEFORE UPDATE ON public.social_channels
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.social_channel_secrets (
  channel_id uuid PRIMARY KEY REFERENCES public.social_channels(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  credentials jsonb NOT NULL DEFAULT '{}'::jsonb
);

GRANT ALL ON public.social_channel_secrets TO service_role;
ALTER TABLE public.social_channel_secrets ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER social_channel_secrets_touch_updated_at
  BEFORE UPDATE ON public.social_channel_secrets
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.social_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  content_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  channel_id uuid REFERENCES public.social_channels(id) ON DELETE SET NULL,
  platform text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  external_url text,
  error text
);

GRANT SELECT ON public.social_publications TO authenticated;
GRANT ALL ON public.social_publications TO service_role;
ALTER TABLE public.social_publications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Account members read their publications"
  ON public.social_publications FOR SELECT TO authenticated
  USING (partner_id = public.current_partner_id() OR public.has_role(auth.uid(), 'admin'));

CREATE INDEX social_publications_content_idx ON public.social_publications(content_id);
CREATE INDEX social_channels_partner_idx ON public.social_channels(partner_id);