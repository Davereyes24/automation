CREATE OR REPLACE FUNCTION public.increment_trainee_xp(p_trainee_id uuid, p_amount integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE new_total integer;
BEGIN
  UPDATE public.trainees
  SET xp = GREATEST(0, xp + p_amount)
  WHERE id = p_trainee_id
  RETURNING xp INTO new_total;
  IF new_total IS NULL THEN RAISE EXCEPTION 'Learner not found'; END IF;
  RETURN new_total;
END;
$$;
REVOKE ALL ON FUNCTION public.increment_trainee_xp(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_trainee_xp(uuid, integer) TO service_role;