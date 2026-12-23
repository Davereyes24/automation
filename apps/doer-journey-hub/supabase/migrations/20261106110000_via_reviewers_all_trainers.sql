-- VIA reviewers: all trainers, not only administrators and managers.
-- Training Facilitators and LDAs can now read the VIA tracker, review items,
-- and be assigned as owners. "HR only" identities stay administrator-only
-- (is_via_admin is unchanged); anonymous Speak Ups still have no identity row.

CREATE OR REPLACE FUNCTION public.is_via_reviewer()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid()
      AND r.role::text IN ('training_facilitator', 'lda', 'manager', 'administrator')
  )
$$;

-- via_review: owner may be any trainer; error text no longer says admin/manager.
DO $mig$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef('public.via_review(uuid, jsonb)'::regprocedure) INTO v_def;
  v_def := replace(v_def,
    $s$r.role::text IN ('administrator', 'manager')$s$,
    $s$r.role::text IN ('training_facilitator', 'lda', 'manager', 'administrator')$s$);
  v_def := replace(v_def, 'Owner must be an administrator or manager.', 'Owner must be a trainer.');
  v_def := replace(v_def, 'Only administrators and managers can review VIA items', 'Only trainers can review VIA items');
  IF position($s$'training_facilitator', 'lda', 'manager', 'administrator'$s$ IN v_def) = 0 THEN
    RAISE EXCEPTION 'via_review owner check not found; migration needs updating';
  END IF;
  EXECUTE v_def;
END
$mig$;
