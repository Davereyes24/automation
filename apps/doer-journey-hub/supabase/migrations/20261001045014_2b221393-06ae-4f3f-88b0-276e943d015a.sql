REVOKE EXECUTE ON FUNCTION public.get_my_ranking() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_ranking() TO authenticated, service_role;
