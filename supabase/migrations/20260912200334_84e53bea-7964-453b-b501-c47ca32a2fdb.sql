REVOKE EXECUTE ON FUNCTION public.is_supermarket_manager() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_supermarket_manager() TO authenticated, service_role;