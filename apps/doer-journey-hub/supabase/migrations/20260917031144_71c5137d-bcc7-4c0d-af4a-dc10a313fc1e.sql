CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

INSERT INTO public.user_roles (user_id, role)
SELECT user_id, role
FROM public.profiles
WHERE user_id IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid()
      AND r.role::text IN ('training_facilitator','lda','manager','administrator')
  )
$$;
REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated, service_role;

CREATE TABLE public.ranking_entries (
  trainee_id uuid PRIMARY KEY REFERENCES public.trainees(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  username text NOT NULL,
  xp integer NOT NULL DEFAULT 0,
  cohort_id uuid NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  journey text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ranking_entries TO authenticated;
GRANT ALL ON public.ranking_entries TO service_role;
ALTER TABLE public.ranking_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learners read eligible ranking peers" ON public.ranking_entries FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR EXISTS (
      SELECT 1 FROM public.trainees me
      WHERE me.user_id = auth.uid()
        AND me.cohort_id = ranking_entries.cohort_id
        AND me.journey = ranking_entries.journey
    )
  );

INSERT INTO public.ranking_entries (trainee_id, user_id, username, xp, cohort_id, journey, active)
SELECT t.id, t.user_id, COALESCE(t.username, 'Doer'), t.xp, t.cohort_id, t.journey, c.status = 'active'
FROM public.trainees t
JOIN public.cohorts c ON c.id = t.cohort_id
WHERE t.user_id IS NOT NULL
ON CONFLICT (trainee_id) DO UPDATE SET
  user_id = EXCLUDED.user_id,
  username = EXCLUDED.username,
  xp = EXCLUDED.xp,
  cohort_id = EXCLUDED.cohort_id,
  journey = EXCLUDED.journey,
  active = EXCLUDED.active,
  updated_at = now();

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
      COALESCE((SELECT c.status = 'active' FROM public.cohorts c WHERE c.id = NEW.cohort_id), false)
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

CREATE TRIGGER trainees_sync_ranking
AFTER INSERT OR UPDATE OF user_id, username, xp, cohort_id, journey ON public.trainees
FOR EACH ROW EXECUTE FUNCTION public.sync_ranking_entry();

CREATE OR REPLACE FUNCTION public.get_my_ranking()
RETURNS TABLE(id uuid, username text, xp integer, relative_position integer, percentile integer)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH eligible AS (
    SELECT r.trainee_id AS id,
           r.username,
           r.xp,
           row_number() OVER (ORDER BY r.xp DESC, r.trainee_id) AS rank_number,
           count(*) OVER () AS total,
           r.user_id
    FROM public.ranking_entries r
    WHERE r.active
  ), mine AS (
    SELECT rank_number, total FROM eligible WHERE user_id = auth.uid()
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
REVOKE ALL ON FUNCTION public.get_my_ranking() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_ranking() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.enforce_trainee_self_update() FROM PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.sync_ranking_entry() FROM PUBLIC, authenticated;