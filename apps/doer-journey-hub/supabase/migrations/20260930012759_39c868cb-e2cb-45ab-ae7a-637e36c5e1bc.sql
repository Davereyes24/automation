CREATE OR REPLACE FUNCTION public.claim_my_trainee()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_local text := split_part(lower(coalesce(auth.jwt()->>'email','')),'@',1);
  v_id uuid;
BEGIN
  IF v_uid IS NULL OR v_email = '' THEN RETURN NULL; END IF;
  SELECT id INTO v_id FROM trainees WHERE user_id = v_uid LIMIT 1;
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  SELECT id INTO v_id FROM trainees WHERE user_id IS NULL AND lower(email) = v_email
    ORDER BY assignment_locked DESC, created_at LIMIT 1;
  IF v_id IS NULL AND split_part(v_email,'@',2) IN ('example.org','example.com','example.edu') THEN
    SELECT id INTO v_id FROM trainees WHERE user_id IS NULL
      AND split_part(lower(email),'@',1) = v_local
      AND split_part(lower(email),'@',2) IN ('example.org','example.com','example.edu')
      ORDER BY assignment_locked DESC, created_at LIMIT 1;
  END IF;
  IF v_id IS NOT NULL THEN
    ALTER TABLE public.trainees DISABLE TRIGGER trainees_protect_managed_fields;
    UPDATE trainees SET user_id = v_uid, first_login_at = coalesce(first_login_at, now()), onboarding_completed = true WHERE id = v_id;
    ALTER TABLE public.trainees ENABLE TRIGGER trainees_protect_managed_fields;
  END IF;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.claim_my_trainee() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_my_trainee() TO authenticated;

-- Link everyone already signed in
ALTER TABLE public.trainees DISABLE TRIGGER trainees_protect_managed_fields;
WITH u AS (
  SELECT u.id uid, lower(u.email) em, split_part(lower(u.email),'@',1) loc FROM auth.users u
  WHERE NOT EXISTS (SELECT 1 FROM trainees t WHERE t.user_id = u.id)
), pick AS (
  SELECT DISTINCT ON (u.uid) u.uid, t.id tid FROM u JOIN trainees t ON t.user_id IS NULL AND (
    lower(t.email) = u.em OR (split_part(lower(t.email),'@',1) = u.loc
      AND split_part(lower(t.email),'@',2) IN ('example.org','example.com','example.edu')
      AND split_part(u.em,'@',2) IN ('example.org','example.com','example.edu')))
  ORDER BY u.uid, (lower(t.email) = u.em) DESC, t.assignment_locked DESC
)
UPDATE trainees t SET user_id = p.uid, first_login_at = coalesce(first_login_at, now()), onboarding_completed = true
FROM pick p WHERE t.id = p.tid;
ALTER TABLE public.trainees ENABLE TRIGGER trainees_protect_managed_fields;