-- VIA (Values in Action) in Doer GO.
-- Spec: docs/superpowers/specs/2026-11-04-via-in-app-design.md (§2, §2a)
--
-- Part 1: helpers, tables, row-level security, via_submit (+ EWS signal).
-- Part 2 (sections 7-8): via_review (+ XP award, EWS escalate/resolve),
-- via_my_submissions, via_mark_seen, via_my_unseen_count.
--
-- Access model: authenticated users never write VIA tables directly; every
-- write goes through a SECURITY DEFINER function in this file. Reviewers
-- (administrator, manager) read submissions; identities are readable by
-- administrators, or by reviewers when visibility = 'reviewers'. Facilitators
-- and LDAs only ever see the ews_flags / action_queue_items rows, which carry
-- no submission text.

-- =============================================================================
-- 1. Role helpers
-- =============================================================================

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
      AND r.role::text IN ('administrator', 'manager')
  )
$$;

CREATE OR REPLACE FUNCTION public.is_via_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid()
      AND r.role::text = 'administrator'
  )
$$;

REVOKE ALL ON FUNCTION public.is_via_reviewer() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_via_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_via_reviewer() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_via_admin() TO authenticated, service_role;

-- =============================================================================
-- 2. Business days (Mon-Fri, Asia/Manila wall clock, no holidays)
--    Mirrors addBusinessDays in src/lib/via.ts: a weekend start first rolls
--    forward to Monday at the same Manila time, then n weekdays are added.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.via_add_business_days(ts timestamptz, n int)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_local timestamp := ts AT TIME ZONE 'Asia/Manila';
  i int;
BEGIN
  IF ts IS NULL THEN
    RETURN NULL;
  END IF;
  WHILE extract(isodow FROM v_local) IN (6, 7) LOOP
    v_local := v_local + interval '1 day';
  END LOOP;
  FOR i IN 1 .. greatest(coalesce(n, 0), 0) LOOP
    v_local := v_local + interval '1 day';
    WHILE extract(isodow FROM v_local) IN (6, 7) LOOP
      v_local := v_local + interval '1 day';
    END LOOP;
  END LOOP;
  RETURN v_local AT TIME ZONE 'Asia/Manila';
END
$$;

-- Internal: only the SECURITY DEFINER functions below call it (they run as owner).
REVOKE ALL ON FUNCTION public.via_add_business_days(timestamptz, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.via_add_business_days(timestamptz, int) TO service_role;

-- =============================================================================
-- 3. Tables
-- =============================================================================

CREATE SEQUENCE IF NOT EXISTS public.via_code_seq;

CREATE TABLE public.via_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  via_code text NOT NULL UNIQUE
    DEFAULT 'VIA-' || lpad(nextval('public.via_code_seq')::text, 4, '0'),
  created_at timestamptz NOT NULL DEFAULT now(),
  pathway text NOT NULL CHECK (pathway IN ('shoutout', 'speak_up', 'idea')),
  category text NOT NULL,
  about text,
  details text NOT NULL CHECK (char_length(details) BETWEEN 20 AND 2000),
  intent text NOT NULL CHECK (intent IN ('awareness', 'consider', 'look_into')),
  visibility text NOT NULL DEFAULT 'reviewers'
    CHECK (visibility IN ('reviewers', 'hr_only', 'anonymous')),
  contact_ok text CHECK (contact_ok IN ('yes', 'no', 'prefer_hr')),
  recognition_consent boolean NOT NULL DEFAULT false,
  triage_level text NOT NULL
    CHECK (triage_level IN ('specialist', 'retention_risk', 'priority', 'routine')),
  due_at timestamptz NOT NULL,
  ack_due_at timestamptz,
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'under_review', 'referred', 'action_in_progress', 'completed', 'closed')),
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  summary text,
  next_step text,
  committee_decision text,
  target_date date,
  disposition text CHECK (disposition IN
    ('implemented', 'in_progress', 'under_consideration', 'referred', 'not_pursued', 'for_awareness')),
  disposition_reason text,
  reply text,
  acknowledged_at timestamptz,
  last_update_at timestamptz,
  xp_awarded_at timestamptz,
  closed_at timestamptz,
  ews_flag_id uuid REFERENCES public.ews_flags(id) ON DELETE SET NULL,
  queue_item_id uuid REFERENCES public.action_queue_items(id) ON DELETE SET NULL,

  -- Category must belong to the pathway (keys mirror VIA_CATEGORIES in src/lib/via.ts).
  CONSTRAINT via_submissions_category_check CHECK (
       (pathway = 'shoutout' AND category IN
          ('fellow_doer', 'dsl', 'trainer', 'founder', 'support_staff'))
    OR (pathway = 'speak_up' AND category IN
          ('founder_placement', 'workload_hours', 'pay_benefits', 'growth_training',
           'dsl_support', 'tools_systems', 'community_culture'))
    OR (pathway = 'idea' AND category IN
          ('processes', 'training', 'doer_experience', 'community', 'tools'))
  ),
  -- Shoutout names who is recognised; other pathways have no "about".
  CONSTRAINT via_submissions_about_check CHECK (
    CASE WHEN pathway = 'shoutout' THEN coalesce(btrim(about), '') <> '' ELSE about IS NULL END
  ),
  -- Anonymous only for Speak Up; anonymous has no contact preference and no ack deadline.
  CONSTRAINT via_submissions_anonymous_check CHECK (visibility <> 'anonymous' OR pathway = 'speak_up'),
  CONSTRAINT via_submissions_contact_check CHECK ((visibility = 'anonymous') = (contact_ok IS NULL)),
  CONSTRAINT via_submissions_ack_check CHECK (visibility <> 'anonymous' OR ack_due_at IS NULL),
  CONSTRAINT via_submissions_consent_check CHECK (NOT recognition_consent OR pathway IN ('shoutout', 'idea')),
  -- Disposition rules (also enforced with friendlier errors in via_review).
  CONSTRAINT via_submissions_not_pursued_check CHECK (
    disposition IS DISTINCT FROM 'not_pursued' OR coalesce(btrim(disposition_reason), '') <> ''
  ),
  CONSTRAINT via_submissions_closed_check CHECK (status <> 'closed' OR disposition IS NOT NULL)
);

CREATE INDEX via_submissions_status_idx ON public.via_submissions (status);
CREATE INDEX via_submissions_triage_level_idx ON public.via_submissions (triage_level);
CREATE INDEX via_submissions_due_at_idx ON public.via_submissions (due_at);

-- Restricted identity register. Name/email are read from trainees; nothing is
-- copied. Anonymous submissions never get a row.
CREATE TABLE public.via_identities (
  submission_id uuid PRIMARY KEY REFERENCES public.via_submissions(id) ON DELETE CASCADE,
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE
);
CREATE INDEX via_identities_trainee_id_idx ON public.via_identities (trainee_id);

CREATE TABLE public.via_learner_seen (
  trainee_id uuid PRIMARY KEY REFERENCES public.trainees(id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now()
);

-- =============================================================================
-- 4. Privileges and row-level security
--    No INSERT/UPDATE/DELETE privilege or policy for anon/authenticated.
-- =============================================================================

REVOKE ALL ON public.via_submissions, public.via_identities, public.via_learner_seen
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.via_code_seq FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.via_submissions, public.via_identities, public.via_learner_seen TO authenticated;
GRANT ALL ON public.via_submissions, public.via_identities, public.via_learner_seen TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.via_code_seq TO service_role;

ALTER TABLE public.via_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.via_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.via_learner_seen ENABLE ROW LEVEL SECURITY;

CREATE POLICY via_submissions_reviewer_read ON public.via_submissions
  FOR SELECT TO authenticated
  USING (public.is_via_reviewer());

CREATE POLICY via_identities_restricted_read ON public.via_identities
  FOR SELECT TO authenticated
  USING (
    public.is_via_admin()
    OR (
      public.is_via_reviewer()
      AND EXISTS (
        SELECT 1 FROM public.via_submissions s
        WHERE s.id = via_identities.submission_id
          AND s.visibility = 'reviewers'
      )
    )
  );

CREATE POLICY via_learner_seen_own_read ON public.via_learner_seen
  FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id());

-- =============================================================================
-- 5. EWS signal (§2a) — internal; called by via_submit and via_review.
--    Writes no submission text: only the trainee name, a fixed reason and a
--    fixed check-in instruction.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.via_raise_signal(p_submission uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v record;
  v_flag_id uuid;
  v_item_id uuid;
BEGIN
  SELECT s.id, s.visibility, s.contact_ok, s.triage_level, s.due_at, s.ews_flag_id,
         t.id AS trainee_id, t.full_name, t.risk_score, t.cohort_id, c.facilitator_id
    INTO v
    FROM public.via_submissions s
    JOIN public.via_identities i ON i.submission_id = s.id
    JOIN public.trainees t ON t.id = i.trainee_id
    LEFT JOIN public.cohorts c ON c.id = t.cohort_id
   WHERE s.id = p_submission
   FOR UPDATE OF s;

  -- Only identified items with visibility = 'reviewers', contact_ok = 'yes',
  -- triage retention_risk and no existing signal. hr_only items must never
  -- reach the staff-visible ews_flags / action_queue_items tables: a manager
  -- could join them back to the submission and recover the hidden identity
  -- (SOP: the Doer chose HR, so Administrators handle it in the tracker).
  IF NOT FOUND
     OR v.visibility IS DISTINCT FROM 'reviewers'
     OR v.contact_ok IS DISTINCT FROM 'yes'
     OR v.triage_level <> 'retention_risk'
     OR v.ews_flag_id IS NOT NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.ews_flags (trainee_id, score, level, reasons)
  VALUES (v.trainee_id, coalesce(v.risk_score, 0), 'yellow', ARRAY['VIA: Retention Risk'])
  RETURNING id INTO v_flag_id;

  INSERT INTO public.action_queue_items
    (assignee_id, trainee_id, cohort_id, item_type, level, title, detail,
     priority, due_date, status, ews_flag_id)
  VALUES
    (v.facilitator_id, v.trainee_id, v.cohort_id, 'via_check_in', 'yellow',
     'VIA check-in: ' || v.full_name,
     'Trainee raised a VIA item and is happy to be contacted. Check in within 1 business day.',
     2, (v.due_at AT TIME ZONE 'Asia/Manila')::date, 'open', v_flag_id)
  RETURNING id INTO v_item_id;

  UPDATE public.via_submissions
     SET ews_flag_id = v_flag_id,
         queue_item_id = v_item_id
   WHERE id = p_submission;
END
$$;

REVOKE ALL ON FUNCTION public.via_raise_signal(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.via_raise_signal(uuid) TO service_role;

-- =============================================================================
-- 6. via_submit — trainee submission
-- =============================================================================

CREATE OR REPLACE FUNCTION public.via_submit(
  p_pathway text,
  p_category text,
  p_about text,
  p_details text,
  p_intent text,
  p_visibility text,
  p_contact_ok text,
  p_recognition_consent boolean
)
RETURNS TABLE (id uuid, via_code text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_variable
DECLARE
  v_trainee uuid := public.my_trainee_id();
  v_now timestamptz := now();
  -- Trim spaces, tabs, CR and LF so padding never counts towards the length rules.
  v_details text := btrim(coalesce(p_details, ''), E' \t\r\n');
  v_about text := nullif(btrim(coalesce(p_about, ''), E' \t\r\n'), '');
  v_contact text := p_contact_ok;
  v_consent boolean := coalesce(p_recognition_consent, false);
  v_triage text;
  v_due timestamptz;
  v_ack timestamptz;
  v_id uuid;
  v_code text;
BEGIN
  IF v_trainee IS NULL THEN
    RAISE EXCEPTION 'Only trainees can submit VIA items' USING ERRCODE = '42501';
  END IF;

  IF p_pathway IS NULL OR p_pathway NOT IN ('shoutout', 'speak_up', 'idea') THEN
    RAISE EXCEPTION 'Choose a pathway.' USING ERRCODE = '22023';
  END IF;

  IF p_category IS NULL OR NOT (
       (p_pathway = 'shoutout' AND p_category IN
          ('fellow_doer', 'dsl', 'trainer', 'founder', 'support_staff'))
    OR (p_pathway = 'speak_up' AND p_category IN
          ('founder_placement', 'workload_hours', 'pay_benefits', 'growth_training',
           'dsl_support', 'tools_systems', 'community_culture'))
    OR (p_pathway = 'idea' AND p_category IN
          ('processes', 'training', 'doer_experience', 'community', 'tools'))
  ) THEN
    RAISE EXCEPTION 'Choose a category.' USING ERRCODE = '22023';
  END IF;

  IF p_pathway = 'shoutout' THEN
    IF v_about IS NULL THEN
      RAISE EXCEPTION 'Tell us who you are recognising.' USING ERRCODE = '22023';
    END IF;
  ELSE
    v_about := NULL;
  END IF;

  IF char_length(v_details) < 20 THEN
    RAISE EXCEPTION 'Please write at least 20 characters.' USING ERRCODE = '22023';
  ELSIF char_length(v_details) > 2000 THEN
    RAISE EXCEPTION 'Please keep it under 2000 characters.' USING ERRCODE = '22023';
  END IF;

  IF p_intent IS NULL OR p_intent NOT IN ('awareness', 'consider', 'look_into') THEN
    RAISE EXCEPTION 'Choose what you would like us to do.' USING ERRCODE = '22023';
  END IF;

  IF p_visibility IS NULL OR p_visibility NOT IN ('reviewers', 'hr_only', 'anonymous') THEN
    RAISE EXCEPTION 'Choose who can see your name.' USING ERRCODE = '22023';
  END IF;

  IF p_visibility = 'anonymous' THEN
    IF p_pathway <> 'speak_up' THEN
      RAISE EXCEPTION 'Only Speak Up can be anonymous.' USING ERRCODE = '22023';
    END IF;
    v_contact := NULL;  -- nobody can reach out to an anonymous submitter
  ELSIF v_contact IS NULL OR v_contact NOT IN ('yes', 'no', 'prefer_hr') THEN
    RAISE EXCEPTION 'Tell us if someone can reach out.' USING ERRCODE = '22023';
  END IF;

  IF p_pathway = 'speak_up' THEN
    v_consent := false;  -- recognition consent applies to Shoutout / Idea only
  END IF;

  -- Auto-triage (mirrors isRetentionRisk in src/lib/via.ts).
  IF p_intent = 'look_into'
     OR (p_pathway = 'speak_up' AND p_category IN ('founder_placement', 'workload_hours', 'pay_benefits')) THEN
    v_triage := 'retention_risk';
    v_due := public.via_add_business_days(v_now, 1);
  ELSE
    v_triage := 'routine';
    v_due := v_now + interval '14 days';
  END IF;

  v_ack := CASE WHEN p_visibility = 'anonymous' THEN NULL
                ELSE public.via_add_business_days(v_now, 2) END;

  INSERT INTO public.via_submissions AS s
    (created_at, pathway, category, about, details, intent, visibility, contact_ok,
     recognition_consent, triage_level, due_at, ack_due_at)
  VALUES
    (v_now, p_pathway, p_category, v_about, v_details, p_intent, p_visibility, v_contact,
     v_consent, v_triage, v_due, v_ack)
  RETURNING s.id, s.via_code INTO v_id, v_code;

  IF p_visibility <> 'anonymous' THEN
    INSERT INTO public.via_identities (submission_id, trainee_id) VALUES (v_id, v_trainee);

    -- EWS signal only for reviewers-visible items; never for hr_only.
    IF v_triage = 'retention_risk' AND v_contact = 'yes' AND p_visibility = 'reviewers' THEN
      PERFORM public.via_raise_signal(v_id);
    END IF;
  END IF;

  RETURN QUERY SELECT v_id, v_code;
END
$$;

REVOKE ALL ON FUNCTION public.via_submit(text, text, text, text, text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.via_submit(text, text, text, text, text, text, text, boolean)
  TO authenticated, service_role;

-- =============================================================================
-- 7. via_review — reviewer edits (administrator, manager)
--    Patch keys: triage_level, status, owner_id, summary, next_step,
--    target_date, committee_decision, disposition, disposition_reason, reply,
--    acknowledged (bool). Unknown keys raise. Validation errors use SQLSTATE
--    22023 (invalid_parameter_value); non-reviewers get 42501; a missing item
--    gets P0002.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.via_review(p_id uuid, p_patch jsonb)
RETURNS public.via_submissions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c_keys constant text[] := ARRAY['triage_level', 'status', 'owner_id', 'summary', 'next_step',
    'target_date', 'committee_decision', 'disposition', 'disposition_reason', 'reply', 'acknowledged'];
  v_now timestamptz := now();
  v_old public.via_submissions;
  v_new public.via_submissions;
  v_key text;
  v_txt text;
  v_trainee uuid;
  v_xp_id uuid;
BEGIN
  IF NOT public.is_via_reviewer() THEN
    RAISE EXCEPTION 'Only administrators and managers can review VIA items' USING ERRCODE = '42501';
  END IF;

  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' THEN
    RAISE EXCEPTION 'Patch must be a JSON object.' USING ERRCODE = '22023';
  END IF;

  FOR v_key IN SELECT jsonb_object_keys(p_patch) LOOP
    IF NOT v_key = ANY (c_keys) THEN
      RAISE EXCEPTION 'Unknown field: %', v_key USING ERRCODE = '22023';
    END IF;
    IF v_key = 'acknowledged' THEN
      IF jsonb_typeof(p_patch -> v_key) <> 'boolean' THEN
        RAISE EXCEPTION 'acknowledged must be true or false.' USING ERRCODE = '22023';
      END IF;
    ELSIF jsonb_typeof(p_patch -> v_key) NOT IN ('string', 'null') THEN
      RAISE EXCEPTION '% must be text or null.', v_key USING ERRCODE = '22023';
    END IF;
  END LOOP;

  -- Lock first so concurrent saves (two tabs) serialise; the XP award relies on it.
  SELECT * INTO v_old FROM public.via_submissions WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'VIA item not found.' USING ERRCODE = 'P0002';
  END IF;
  v_new := v_old;

  IF p_patch ? 'triage_level' THEN
    v_new.triage_level := p_patch ->> 'triage_level';
    IF v_new.triage_level IS NULL
       OR v_new.triage_level NOT IN ('specialist', 'retention_risk', 'priority', 'routine') THEN
      RAISE EXCEPTION 'Choose a valid triage level.' USING ERRCODE = '22023';
    END IF;
    -- A triage change recalculates the deadline for the new level; deadlines
    -- only tighten, never extend. Done before the UPDATE so via_raise_signal
    -- dates the check-in queue item from the new due_at.
    IF v_new.triage_level IS DISTINCT FROM v_old.triage_level THEN
      v_new.due_at := least(v_old.due_at, CASE v_new.triage_level
        WHEN 'specialist' THEN
          (date_trunc('day', v_now AT TIME ZONE 'Asia/Manila') + interval '23:59:59') AT TIME ZONE 'Asia/Manila'
        WHEN 'retention_risk' THEN public.via_add_business_days(v_now, 1)
        WHEN 'priority' THEN public.via_add_business_days(v_now, 5)
        ELSE v_old.due_at  -- routine: unchanged
      END);
    END IF;
  END IF;

  IF p_patch ? 'status' THEN
    v_new.status := p_patch ->> 'status';
    IF v_new.status IS NULL OR v_new.status NOT IN
       ('new', 'under_review', 'referred', 'action_in_progress', 'completed', 'closed') THEN
      RAISE EXCEPTION 'Choose a valid status.' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF p_patch ? 'owner_id' THEN
    v_txt := nullif(btrim(p_patch ->> 'owner_id'), '');
    IF v_txt IS NULL THEN
      v_new.owner_id := NULL;
    ELSE
      BEGIN
        v_new.owner_id := v_txt::uuid;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'Owner must be an administrator or manager.' USING ERRCODE = '22023';
      END;
      -- owner_id is a profiles.id; the profile's user must be a reviewer.
      IF NOT EXISTS (
        SELECT 1
          FROM public.profiles p
          JOIN public.user_roles r ON r.user_id = p.user_id
         WHERE p.id = v_new.owner_id
           AND r.role::text IN ('administrator', 'manager')
      ) THEN
        RAISE EXCEPTION 'Owner must be an administrator or manager.' USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;

  IF p_patch ? 'target_date' THEN
    v_txt := nullif(btrim(p_patch ->> 'target_date'), '');
    -- Only a plain calendar date; rejects 'infinity', 'today', 'epoch' and the like.
    IF v_txt IS NOT NULL AND v_txt !~ '^\d{4}-\d{2}-\d{2}$' THEN
      RAISE EXCEPTION 'Target date must be a date (YYYY-MM-DD).' USING ERRCODE = '22023';
    END IF;
    BEGIN
      v_new.target_date := v_txt::date;
    EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
      RAISE EXCEPTION 'Target date must be a date (YYYY-MM-DD).' USING ERRCODE = '22023';
    END;
  END IF;

  IF p_patch ? 'disposition' THEN
    v_new.disposition := nullif(btrim(p_patch ->> 'disposition'), '');
    IF v_new.disposition IS NOT NULL AND v_new.disposition NOT IN
       ('implemented', 'in_progress', 'under_consideration', 'referred', 'not_pursued', 'for_awareness') THEN
      RAISE EXCEPTION 'Choose a valid outcome.' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Free text: blank means cleared.
  IF p_patch ? 'summary' THEN
    v_new.summary := nullif(btrim(p_patch ->> 'summary'), '');
  END IF;
  IF p_patch ? 'next_step' THEN
    v_new.next_step := nullif(btrim(p_patch ->> 'next_step'), '');
  END IF;
  IF p_patch ? 'committee_decision' THEN
    v_new.committee_decision := nullif(btrim(p_patch ->> 'committee_decision'), '');
  END IF;
  IF p_patch ? 'disposition_reason' THEN
    v_new.disposition_reason := nullif(btrim(p_patch ->> 'disposition_reason'), '');
  END IF;
  IF p_patch ? 'reply' THEN
    v_new.reply := nullif(btrim(p_patch ->> 'reply'), '');
  END IF;

  -- Cross-field rules, checked on the resulting row.
  IF v_new.disposition = 'not_pursued' AND v_new.disposition_reason IS NULL THEN
    RAISE EXCEPTION 'Give a reason when an item is not pursued.' USING ERRCODE = '22023';
  END IF;
  IF v_new.status = 'closed' AND v_new.disposition IS NULL THEN
    RAISE EXCEPTION 'Choose an outcome before closing.' USING ERRCODE = '22023';
  END IF;

  -- Timestamps. acknowledged_at keeps the first acknowledgement.
  IF v_new.acknowledged_at IS NULL
     AND ((p_patch -> 'acknowledged') = 'true'::jsonb OR v_new.reply IS NOT NULL) THEN
    v_new.acknowledged_at := v_now;
  END IF;
  IF v_new.status IS DISTINCT FROM v_old.status
     OR v_new.reply IS DISTINCT FROM v_old.reply
     OR v_new.disposition IS DISTINCT FROM v_old.disposition THEN
    v_new.last_update_at := v_now;
  END IF;
  IF v_new.status = 'closed' THEN
    IF v_old.status <> 'closed' THEN
      v_new.closed_at := v_now;
    END IF;
  ELSE
    v_new.closed_at := NULL;  -- reopened
  END IF;

  UPDATE public.via_submissions
     SET triage_level = v_new.triage_level,
         due_at = v_new.due_at,
         status = v_new.status,
         owner_id = v_new.owner_id,
         summary = v_new.summary,
         next_step = v_new.next_step,
         target_date = v_new.target_date,
         committee_decision = v_new.committee_decision,
         disposition = v_new.disposition,
         disposition_reason = v_new.disposition_reason,
         reply = v_new.reply,
         acknowledged_at = v_new.acknowledged_at,
         last_update_at = v_new.last_update_at,
         closed_at = v_new.closed_at
   WHERE id = p_id;

  -- EWS signal (§2a). via_raise_signal owns the eligibility rules (identified,
  -- visibility 'reviewers', contact_ok 'yes', retention_risk, no signal yet)
  -- and is idempotent. Closed items need no check-in.
  IF v_new.triage_level = 'retention_risk' AND v_new.status <> 'closed' THEN
    PERFORM public.via_raise_signal(p_id);
  END IF;

  -- Closing resolves the linked signal.
  IF v_new.status = 'closed' THEN
    UPDATE public.ews_flags SET resolved = true
     WHERE id = v_old.ews_flag_id AND NOT resolved;
    UPDATE public.action_queue_items SET status = 'done'
     WHERE id = v_old.queue_item_id AND status <> 'done';
  END IF;

  -- XP: 30 once per submission for an identified Shoutout (any outcome except
  -- not_pursued) or Idea (implemented / in_progress). Never reversed. The row
  -- lock above plus the (trainee_id, source_key) unique index make it exactly once.
  -- Only visibility = 'reviewers' earns XP: xp_events is readable by all staff, so
  -- a 'via:<id>' row would reveal an hr_only submitter (anonymous has no identity).
  IF v_old.xp_awarded_at IS NULL
     AND v_new.visibility = 'reviewers'
     AND (   (v_new.pathway = 'shoutout' AND v_new.disposition IS NOT NULL
              AND v_new.disposition <> 'not_pursued')
          OR (v_new.pathway = 'idea' AND v_new.disposition IN ('implemented', 'in_progress'))) THEN
    SELECT i.trainee_id INTO v_trainee FROM public.via_identities i WHERE i.submission_id = p_id;
    IF v_trainee IS NOT NULL THEN
      INSERT INTO public.xp_events (trainee_id, action, xp, source_key)
      VALUES (v_trainee,
              CASE v_new.pathway WHEN 'shoutout' THEN 'via_shoutout' ELSE 'via_idea' END,
              30, 'via:' || p_id)
      ON CONFLICT (trainee_id, source_key) WHERE source_key IS NOT NULL DO NOTHING
      RETURNING id INTO v_xp_id;

      IF v_xp_id IS NOT NULL THEN
        UPDATE public.trainees SET xp = xp + 30 WHERE id = v_trainee;
        UPDATE public.via_submissions SET xp_awarded_at = v_now WHERE id = p_id;
      END IF;
    END IF;
  END IF;

  SELECT * INTO v_new FROM public.via_submissions WHERE id = p_id;
  RETURN v_new;
END
$$;

REVOKE ALL ON FUNCTION public.via_review(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.via_review(uuid, jsonb) TO authenticated, service_role;

-- =============================================================================
-- 8. Learner functions — the only way trainees read their own VIA items.
--    Trainee-safe columns only: no owner, summary, next step, committee
--    decision, triage, target date or anyone else's identity.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.via_my_submissions()
RETURNS TABLE (
  id uuid,
  via_code text,
  created_at timestamptz,
  pathway text,
  category text,
  about text,
  details text,
  status text,
  disposition text,
  disposition_reason text,
  reply text,
  last_update_at timestamptz,
  xp_awarded_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id, s.via_code, s.created_at, s.pathway, s.category, s.about, s.details,
         s.status, s.disposition, s.disposition_reason, s.reply, s.last_update_at,
         s.xp_awarded_at
    FROM public.via_identities i
    JOIN public.via_submissions s ON s.id = i.submission_id
   WHERE i.trainee_id = public.my_trainee_id()
   ORDER BY s.created_at DESC, s.via_code DESC
$$;

-- Upserts the caller's "seen" time. No-op for callers who are not trainees.
CREATE OR REPLACE FUNCTION public.via_mark_seen()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trainee uuid := public.my_trainee_id();
BEGIN
  IF v_trainee IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO public.via_learner_seen (trainee_id, seen_at)
  VALUES (v_trainee, now())
  ON CONFLICT (trainee_id) DO UPDATE SET seen_at = EXCLUDED.seen_at;
END
$$;

-- Own items updated since the caller last opened My VIA (any update when
-- there is no seen row). 0 for callers who are not trainees.
CREATE OR REPLACE FUNCTION public.via_my_unseen_count()
RETURNS int
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::int
    FROM public.via_identities i
    JOIN public.via_submissions s ON s.id = i.submission_id
    LEFT JOIN public.via_learner_seen ls ON ls.trainee_id = i.trainee_id
   WHERE i.trainee_id = public.my_trainee_id()
     AND s.last_update_at IS NOT NULL
     AND (ls.seen_at IS NULL OR s.last_update_at > ls.seen_at)
$$;

REVOKE ALL ON FUNCTION public.via_my_submissions() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.via_mark_seen() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.via_my_unseen_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.via_my_submissions() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.via_mark_seen() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.via_my_unseen_count() TO authenticated, service_role;
