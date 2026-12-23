
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.current_role_name() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.current_role_name() TO authenticated;
