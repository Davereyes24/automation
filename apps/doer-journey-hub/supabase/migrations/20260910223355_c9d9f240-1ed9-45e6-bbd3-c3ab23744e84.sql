CREATE OR REPLACE FUNCTION public.get_leaderboard()
RETURNS TABLE (
  id uuid,
  username text,
  photo_url text,
  xp integer,
  streak_days integer,
  cohort_id uuid,
  ob_cohort_number integer,
  journey text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT t.id, COALESCE(t.username, 'Doer'), t.photo_url, t.xp,
         t.streak_days, t.cohort_id, t.ob_cohort_number, t.journey
  FROM public.trainees t
  WHERE auth.uid() IS NOT NULL
  ORDER BY t.xp DESC
$$;

REVOKE ALL ON FUNCTION public.get_leaderboard() FROM public;
REVOKE ALL ON FUNCTION public.get_leaderboard() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_leaderboard() TO authenticated;