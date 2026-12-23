-- Lets trainers exclude a Doer from cohort stats (e.g. Learning Lab access
-- suspended) without deleting them. Excluded Doers stay in the database and
-- are still visible on their own profile, but are left out of cohort
-- attendance, progress, EWS and the leaderboard.

ALTER TABLE public.trainees
  ADD COLUMN IF NOT EXISTS excluded_from_stats boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS excluded_reason text,
  ADD COLUMN IF NOT EXISTS excluded_at timestamptz,
  ADD COLUMN IF NOT EXISTS excluded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.trainees.excluded_from_stats IS
  'When true, the Doer is left out of cohort attendance, progress, EWS and leaderboard stats (e.g. Learning Lab access suspended).';

CREATE INDEX IF NOT EXISTS trainees_excluded_from_stats_idx
  ON public.trainees (excluded_from_stats) WHERE excluded_from_stats;

-- Leaderboard: excluded Doers are not ranked.
CREATE OR REPLACE FUNCTION public.sync_ranking_entry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NULL THEN
    DELETE FROM public.ranking_entries WHERE trainee_id = NEW.id;
  ELSE
    INSERT INTO public.ranking_entries (trainee_id, user_id, username, xp, cohort_id, journey, active)
    VALUES (
      NEW.id,
      NEW.user_id,
      COALESCE(NEW.username, 'Doer'),
      NEW.xp,
      NEW.cohort_id,
      NEW.journey,
      NOT NEW.excluded_from_stats
        AND COALESCE((SELECT c.status = 'active' FROM public.cohorts c WHERE c.id = NEW.cohort_id), false)
    )
    ON CONFLICT (trainee_id) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      username = EXCLUDED.username,
      xp = EXCLUDED.xp,
      cohort_id = EXCLUDED.cohort_id,
      journey = EXCLUDED.journey,
      active = EXCLUDED.active,
      updated_at = now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trainees_sync_ranking ON public.trainees;
CREATE TRIGGER trainees_sync_ranking
AFTER INSERT OR UPDATE OF user_id, username, xp, cohort_id, journey, excluded_from_stats ON public.trainees
FOR EACH ROW EXECUTE FUNCTION public.sync_ranking_entry();
