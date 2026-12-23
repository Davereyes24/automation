-- Each Doer's first day in Doer GO (earliest app open, check-in or workbook
-- answer). The health score only expects workbook engagement from this day.
CREATE OR REPLACE FUNCTION public.ews_first_active_days()
RETURNS TABLE (trainee_id uuid, first_day date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.trainee_id, min(a.day)::date AS first_day
  FROM (
    SELECT e.trainee_id, (e.occurred_at AT TIME ZONE 'Asia/Manila')::date AS day FROM public.learner_activity_events e
    UNION ALL
    SELECT c.trainee_id, c.checkin_date FROM public.daily_checkins c
    UNION ALL
    SELECT w.trainee_id, (w.created_at AT TIME ZONE 'Asia/Manila')::date FROM public.workbook_activity_submissions w
  ) a
  WHERE public.is_staff()
  GROUP BY a.trainee_id;
$$;

REVOKE ALL ON FUNCTION public.ews_first_active_days() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ews_first_active_days() TO authenticated;
