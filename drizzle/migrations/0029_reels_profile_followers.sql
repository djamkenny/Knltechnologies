CREATE TABLE public.reel_profile_followers (
  visitor_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.reel_profile_followers TO service_role;
ALTER TABLE public.reel_profile_followers ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reel_profile_follower_count()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT count(*)::int FROM public.reel_profile_followers $$;
GRANT EXECUTE ON FUNCTION public.reel_profile_follower_count() TO anon, authenticated, service_role;