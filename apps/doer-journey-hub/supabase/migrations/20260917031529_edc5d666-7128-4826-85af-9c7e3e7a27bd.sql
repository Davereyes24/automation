CREATE OR REPLACE FUNCTION public.enforce_trainee_self_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_staff() THEN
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
REVOKE ALL ON FUNCTION public.enforce_trainee_self_update() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.enforce_profile_role_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_staff() AND OLD.role IS DISTINCT FROM NEW.role THEN
    RAISE EXCEPTION 'Only administrators can change roles';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_profile_role_update() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_protect_role
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_role_update();

CREATE OR REPLACE FUNCTION public.sync_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NOT NULL THEN
    DELETE FROM public.user_roles WHERE user_id = NEW.user_id;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.user_id, NEW.role);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_profile_role() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_sync_role
AFTER INSERT OR UPDATE OF user_id, role ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_role();