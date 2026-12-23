CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.role::text IN ('training_facilitator','lda','manager','administrator')
  )
$$;

CREATE OR REPLACE FUNCTION public.enforce_trainee_self_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_staff() THEN
    RETURN NEW;
  END IF;

  IF OLD.user_id IS DISTINCT FROM NEW.user_id THEN
    IF NOT (OLD.user_id IS NULL AND NEW.user_id = auth.uid() AND OLD.email = auth.jwt()->>'email') THEN
      RAISE EXCEPTION 'Learners cannot change account ownership';
    END IF;
  END IF;

  IF OLD.cohort_id IS DISTINCT FROM NEW.cohort_id
    OR OLD.full_name IS DISTINCT FROM NEW.full_name
    OR OLD.email IS DISTINCT FROM NEW.email
    OR OLD.phone IS DISTINCT FROM NEW.phone
    OR OLD.project_status IS DISTINCT FROM NEW.project_status
    OR OLD.founder_readiness IS DISTINCT FROM NEW.founder_readiness
    OR OLD.risk_level IS DISTINCT FROM NEW.risk_level
    OR OLD.risk_score IS DISTINCT FROM NEW.risk_score
    OR OLD.journey IS DISTINCT FROM NEW.journey
    OR OLD.journey_step IS DISTINCT FROM NEW.journey_step
    OR OLD.xp IS DISTINCT FROM NEW.xp
    OR OLD.streak_days IS DISTINCT FROM NEW.streak_days
    OR OLD.learning_path IS DISTINCT FROM NEW.learning_path
    OR OLD.onboarding_track IS DISTINCT FROM NEW.onboarding_track
    OR OLD.username IS DISTINCT FROM NEW.username
    OR OLD.ob_cohort_number IS DISTINCT FROM NEW.ob_cohort_number
    OR OLD.shift_start IS DISTINCT FROM NEW.shift_start
    OR OLD.shift_end IS DISTINCT FROM NEW.shift_end
    OR OLD.break_minutes IS DISTINCT FROM NEW.break_minutes
    OR OLD.in_masterlist IS DISTINCT FROM NEW.in_masterlist
  THEN
    RAISE EXCEPTION 'This field is managed by the training team';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trainees_protect_managed_fields ON public.trainees;
CREATE TRIGGER trainees_protect_managed_fields
BEFORE UPDATE ON public.trainees
FOR EACH ROW EXECUTE FUNCTION public.enforce_trainee_self_update();

DROP POLICY IF EXISTS "profiles_read" ON public.profiles;
CREATE POLICY "profiles_read_own_or_staff" ON public.profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff());

DROP POLICY IF EXISTS "cohorts_all" ON public.cohorts;
CREATE POLICY "cohorts_read_signed_in" ON public.cohorts FOR SELECT TO authenticated USING (true);
CREATE POLICY "cohorts_staff_manage" ON public.cohorts FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "cohort_days_all" ON public.cohort_days;
CREATE POLICY "cohort_days_read_signed_in" ON public.cohort_days FOR SELECT TO authenticated USING (true);
CREATE POLICY "cohort_days_staff_manage" ON public.cohort_days FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "trainees_all" ON public.trainees;
CREATE POLICY "trainees_read_own_or_staff" ON public.trainees FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff());
CREATE POLICY "trainees_insert_own_or_staff" ON public.trainees FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_staff());
CREATE POLICY "trainees_update_own_or_staff" ON public.trainees FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_staff())
  WITH CHECK (user_id = auth.uid() OR public.is_staff());
CREATE POLICY "trainees_staff_delete" ON public.trainees FOR DELETE TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "attendance_all" ON public.attendance_records;
CREATE POLICY "attendance_read_own_or_staff" ON public.attendance_records FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY "attendance_staff_manage" ON public.attendance_records FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "learning_all" ON public.learning_progress;
CREATE POLICY "learning_read_own_or_staff" ON public.learning_progress FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY "learning_staff_manage" ON public.learning_progress FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "engagement_all" ON public.engagement_scores;
CREATE POLICY "engagement_read_own_or_staff" ON public.engagement_scores FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY "engagement_staff_manage" ON public.engagement_scores FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "ews_rules_all" ON public.ews_rules;
CREATE POLICY "ews_rules_staff_only" ON public.ews_rules FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "ews_flags_all" ON public.ews_flags;
CREATE POLICY "ews_flags_staff_only" ON public.ews_flags FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "queue_all" ON public.action_queue_items;
CREATE POLICY "queue_staff_only" ON public.action_queue_items FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "interventions_all" ON public.interventions;
CREATE POLICY "interventions_staff_only" ON public.interventions FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "notes_all" ON public.coaching_notes;
CREATE POLICY "notes_staff_only" ON public.coaching_notes FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "submissions_all" ON public.project_submissions;
CREATE POLICY "submissions_read_own_or_staff" ON public.project_submissions FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY "submissions_insert_own_or_staff" ON public.project_submissions FOR INSERT TO authenticated
  WITH CHECK (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY "submissions_staff_update" ON public.project_submissions FOR UPDATE TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Learners manage own quiz attempts" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_read_own_or_staff" ON public.quiz_attempts FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY "quiz_attempts_staff_manage" ON public.quiz_attempts FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "own cfu insert" ON public.cfu_attempts;
CREATE POLICY "cfu_staff_manage" ON public.cfu_attempts FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "own challenge insert" ON public.challenge_completions;
CREATE POLICY "challenge_staff_manage" ON public.challenge_completions FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "xp_insert" ON public.xp_events;
CREATE POLICY "xp_staff_manage" ON public.xp_events FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE OR REPLACE FUNCTION public.get_my_ranking()
RETURNS TABLE(id uuid, username text, xp integer, relative_position integer, percentile integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH me AS (
    SELECT id, cohort_id, journey
    FROM public.trainees
    WHERE user_id = auth.uid()
    LIMIT 1
  ), eligible AS (
    SELECT t.id,
           COALESCE(t.username, 'Doer') AS username,
           t.xp,
           row_number() OVER (ORDER BY t.xp DESC, t.id) AS rank_number,
           count(*) OVER () AS total
    FROM public.trainees t
    JOIN public.cohorts c ON c.id = t.cohort_id AND c.status = 'active'
    JOIN me ON me.cohort_id = t.cohort_id AND me.journey = t.journey
    WHERE t.user_id IS NOT NULL
  ), mine AS (
    SELECT rank_number, total FROM eligible WHERE id = (SELECT id FROM me)
  )
  SELECT e.id,
         e.username,
         e.xp,
         (e.rank_number - mine.rank_number)::integer AS relative_position,
         GREATEST(1, CEIL((mine.rank_number::numeric / NULLIF(mine.total, 0)) * 100)::integer) AS percentile
  FROM eligible e
  CROSS JOIN mine
  WHERE e.rank_number BETWEEN mine.rank_number - 1 AND mine.rank_number + 1
  ORDER BY e.rank_number;
$$;
REVOKE ALL ON FUNCTION public.get_leaderboard() FROM authenticated;
REVOKE ALL ON FUNCTION public.get_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_leaderboard() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_my_ranking() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_ranking() TO service_role;