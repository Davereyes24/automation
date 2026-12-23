CREATE OR REPLACE FUNCTION public.award_my_daily_app_open_xp()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  learner_id uuid;
  reward_event_id uuid;
  reward_day text := to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT id INTO learner_id
  FROM public.trainees
  WHERE user_id = auth.uid()
  FOR UPDATE;

  IF learner_id IS NULL THEN
    RETURN 0;
  END IF;

  INSERT INTO public.xp_events (trainee_id, action, xp, source_key)
  VALUES (learner_id, 'Opened Doer GO', 5, 'app-open:' || reward_day)
  ON CONFLICT (trainee_id, source_key) WHERE source_key IS NOT NULL
  DO NOTHING
  RETURNING id INTO reward_event_id;

  IF reward_event_id IS NULL THEN
    RETURN 0;
  END IF;

  UPDATE public.trainees SET xp = xp + 5 WHERE id = learner_id;
  RETURN 5;
END;
$$;

REVOKE ALL ON FUNCTION public.award_my_daily_app_open_xp() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_my_daily_app_open_xp() TO authenticated;
COMMENT ON FUNCTION public.award_my_daily_app_open_xp() IS 'Awards the authenticated learner 5 XP once per Philippine calendar day, atomically with the XP event. Independent of Sprout attendance and check-in streaks.';