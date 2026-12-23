-- VIA part 1: via_submit, deadlines, EWS signal and row-level security.
-- Each test runs in its own transaction and is rolled back.
\set ON_ERROR_STOP 1
SET client_min_messages = notice;

-- triage_retention_by_category ---------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('speak_up', 'pay_benefits', NULL,
    'My allowance has been late for two months now.', 'awareness', 'reviewers', 'no', false);
  PERFORM tst.check(r.via_code ~ '^VIA-[0-9]{4,}$', 'via_code format: ' || coalesce(r.via_code, 'null'));
  PERFORM tst.logout();
  SELECT * INTO s FROM public.via_submissions WHERE id = r.id;
  PERFORM tst.check(s.triage_level = 'retention_risk', 'speak_up/pay_benefits is retention_risk');
  PERFORM tst.check(s.due_at = public.via_add_business_days(now(), 1), 'retention due = +1 business day');
  PERFORM tst.check(s.ack_due_at = public.via_add_business_days(now(), 2), 'ack due = +2 business days');
  PERFORM tst.check(s.status = 'new', 'status defaults to new');
  PERFORM tst.check(s.about IS NULL, 'about is null for speak_up');
  RAISE NOTICE 'PASS triage_retention_by_category';
END $$;
ROLLBACK;

-- triage_retention_by_intent -------------------------------------------------
BEGIN;
DO $$
DECLARE r1 record; r2 record; s record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r1 FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'look_into', 'reviewers', 'no', true);
  SELECT * INTO r2 FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.logout();
  SELECT * INTO s FROM public.via_submissions WHERE id = r1.id;
  PERFORM tst.check(s.triage_level = 'retention_risk', 'idea + look_into is retention_risk');
  PERFORM tst.check(s.recognition_consent, 'recognition consent stored for idea');
  SELECT * INTO s FROM public.via_submissions WHERE id = r2.id;
  PERFORM tst.check(s.triage_level = 'routine', 'idea + consider is routine');
  PERFORM tst.check(abs(extract(epoch FROM s.due_at - (now() + interval '14 days'))) <= 60,
    'routine due = now + 14 days');
  RAISE NOTICE 'PASS triage_retention_by_intent';
END $$;
ROLLBACK;

-- anonymous_has_no_identity --------------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record; n int;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('speak_up', 'workload_hours', NULL,
    'Shifts keep getting extended without notice.', 'look_into', 'anonymous', 'yes', false);
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.via_identities WHERE submission_id = r.id;
  PERFORM tst.check(n = 0, 'anonymous submission has no identity row');
  SELECT * INTO s FROM public.via_submissions WHERE id = r.id;
  PERFORM tst.check(s.ack_due_at IS NULL, 'anonymous ack_due_at is null');
  PERFORM tst.check(s.contact_ok IS NULL, 'anonymous contact_ok is null');
  PERFORM tst.check(s.ews_flag_id IS NULL AND s.queue_item_id IS NULL, 'anonymous raises no signal');
  SELECT count(*) INTO n FROM public.ews_flags;
  PERFORM tst.check(n = 0, 'no ews flag for anonymous');
  SELECT count(*) INTO n FROM public.action_queue_items;
  PERFORM tst.check(n = 0, 'no queue item for anonymous');
  RAISE NOTICE 'PASS anonymous_has_no_identity';
END $$;
ROLLBACK;

-- submit_rejects_invalid -----------------------------------------------------
BEGIN;
DO $$
DECLARE n int;
BEGIN
  PERFORM tst.login('A');
  PERFORM tst.expect_error('anonymous shoutout', $q$ SELECT public.via_submit('shoutout', 'trainer', 'Coach Ben',
    'Ben stayed late to help me with my demo.', 'awareness', 'anonymous', NULL, false) $q$);
  PERFORM tst.expect_error('19-char details', $q$ SELECT public.via_submit('speak_up', 'dsl_support', NULL,
    '1234567890123456789', 'awareness', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('19-char details after trim', $q$ SELECT public.via_submit('speak_up', 'dsl_support', NULL,
    '   1234567890123456789   ', 'awareness', 'reviewers', 'no', false) $q$);
  -- Newline / tab / CR padding is trimmed too and never counts towards the 20-char minimum.
  PERFORM tst.expect_error('19-char details padded with newlines', $q$ SELECT public.via_submit('speak_up', 'dsl_support', NULL,
    E'\n\n\t1234567890123456789\r\n\n', 'awareness', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('shoutout with newline-only about', $q$ SELECT public.via_submit('shoutout', 'trainer', E'\n\t\r\n',
    'Ben stayed late to help me with my demo.', 'awareness', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('2001-char details', $q$ SELECT public.via_submit('speak_up', 'dsl_support', NULL,
    repeat('x', 2001), 'awareness', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('shoutout without about', $q$ SELECT public.via_submit('shoutout', 'trainer', NULL,
    'Ben stayed late to help me with my demo.', 'awareness', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('shoutout with blank about', $q$ SELECT public.via_submit('shoutout', 'trainer', '   ',
    'Ben stayed late to help me with my demo.', 'awareness', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('unknown category', $q$ SELECT public.via_submit('speak_up', 'parking', NULL,
    'There is never enough parking near the office.', 'awareness', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('category from another pathway', $q$ SELECT public.via_submit('idea', 'pay_benefits', NULL,
    'There is never enough parking near the office.', 'awareness', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('unknown pathway', $q$ SELECT public.via_submit('rant', 'tools', NULL,
    'There is never enough parking near the office.', 'awareness', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('unknown intent', $q$ SELECT public.via_submit('idea', 'tools', NULL,
    'There is never enough parking near the office.', 'urgent', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('unknown visibility', $q$ SELECT public.via_submit('idea', 'tools', NULL,
    'There is never enough parking near the office.', 'consider', 'everyone', 'no', false) $q$);
  PERFORM tst.expect_error('identified without contact_ok', $q$ SELECT public.via_submit('idea', 'tools', NULL,
    'There is never enough parking near the office.', 'consider', 'reviewers', NULL, false) $q$);
  PERFORM tst.expect_error('bad contact_ok', $q$ SELECT public.via_submit('idea', 'tools', NULL,
    'There is never enough parking near the office.', 'consider', 'reviewers', 'maybe', false) $q$);
  PERFORM tst.logout();
  PERFORM tst.login('admin');
  PERFORM tst.expect_error('non-trainee caller', $q$ SELECT public.via_submit('idea', 'tools', NULL,
    'There is never enough parking near the office.', 'consider', 'reviewers', 'no', false) $q$);
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.via_submissions;
  PERFORM tst.check(n = 0, 'no rows written by rejected submissions');
  RAISE NOTICE 'PASS submit_rejects_invalid';
END $$;
ROLLBACK;

-- deadlines_friday -------------------------------------------------------------
BEGIN;
SET LOCAL TIME ZONE 'UTC';
DO $$
BEGIN
  PERFORM tst.check(public.via_add_business_days('2026-11-06 18:00+08', 1) = '2026-11-09 18:00+08',
    'Friday 18:00 Manila +1 = Monday 18:00');
  PERFORM tst.check(public.via_add_business_days('2026-11-06 18:00+08', 2) = '2026-11-10 18:00+08',
    'Friday 18:00 Manila +2 = Tuesday 18:00');
  -- Friday 23:30 Manila is still Friday 15:30 UTC: must not be treated as Thursday/Saturday.
  PERFORM tst.check(public.via_add_business_days('2026-11-06 23:30+08', 1) = '2026-11-09 23:30+08',
    'Friday 23:30 Manila +1 = Monday 23:30');
  -- Saturday 01:00 Manila (Friday 17:00 UTC) rolls to Monday, then +1 = Tuesday.
  PERFORM tst.check(public.via_add_business_days('2026-11-07 01:00+08', 1) = '2026-11-10 01:00+08',
    'Saturday 01:00 Manila +1 = Tuesday 01:00');
  PERFORM tst.check(public.via_add_business_days('2026-11-08 12:00+08', 1) = '2026-11-10 12:00+08',
    'Sunday noon Manila +1 = Tuesday noon');
  PERFORM tst.check(public.via_add_business_days('2026-11-04 09:00+08', 1) = '2026-11-05 09:00+08',
    'Wednesday +1 = Thursday');
  PERFORM tst.check(public.via_add_business_days('2026-11-05 09:00+08', 2) = '2026-11-09 09:00+08',
    'Thursday +2 = Monday');
  RAISE NOTICE 'PASS deadlines_friday';
END $$;
ROLLBACK;

-- signal_only_when_contact_yes ---------------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record; f record; q record; n int;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('speak_up', 'founder_placement', NULL,
    'My founder keeps changing my role every week.', 'awareness', 'reviewers', 'yes', false);
  PERFORM tst.logout();

  SELECT * INTO s FROM public.via_submissions WHERE id = r.id;
  SELECT count(*) INTO n FROM public.ews_flags;
  PERFORM tst.check(n = 1, 'exactly one ews flag');
  SELECT * INTO f FROM public.ews_flags;
  PERFORM tst.check(f.trainee_id = tst.trainee('A'), 'flag is for trainee A');
  PERFORM tst.check(f.level = 'yellow', 'flag level yellow');
  PERFORM tst.check(f.reasons = ARRAY['VIA: Retention Risk'], 'flag reasons');
  PERFORM tst.check(f.score = 37, 'flag score = trainee risk_score');
  PERFORM tst.check(NOT f.resolved, 'flag open');
  PERFORM tst.check(s.ews_flag_id = f.id, 'submission stores ews_flag_id');

  SELECT count(*) INTO n FROM public.action_queue_items;
  PERFORM tst.check(n = 1, 'exactly one queue item');
  SELECT * INTO q FROM public.action_queue_items;
  PERFORM tst.check(q.item_type = 'via_check_in', 'queue item type');
  PERFORM tst.check(q.assignee_id = tst.profile('fac'), 'assignee = cohort facilitator');
  PERFORM tst.check(q.trainee_id = tst.trainee('A'), 'queue item trainee');
  PERFORM tst.check(q.cohort_id = 'c0000000-0000-0000-0000-0000000000c1', 'queue item cohort');
  PERFORM tst.check(q.level = 'yellow', 'queue item level');
  PERFORM tst.check(q.priority = 2, 'queue item priority');
  PERFORM tst.check(q.status = 'open', 'queue item open');
  PERFORM tst.check(q.title = 'VIA check-in: Alice Trainee', 'queue item title');
  PERFORM tst.check(q.detail = 'Trainee raised a VIA item and is happy to be contacted. Check in within 1 business day.',
    'queue item detail');
  PERFORM tst.check(q.due_date = (s.due_at AT TIME ZONE 'Asia/Manila')::date, 'queue due_date = submission due date');
  PERFORM tst.check(s.queue_item_id = q.id, 'submission stores queue_item_id');
  -- No submission text leaks into staff-wide EWS rows.
  PERFORM tst.check(position('founder keeps' IN q.title || coalesce(q.detail, '') || array_to_string(f.reasons, ' ')) = 0,
    'no submission text in flag/queue');

  PERFORM tst.login('A');
  PERFORM public.via_submit('speak_up', 'founder_placement', NULL,
    'My founder keeps changing my role every week.', 'awareness', 'reviewers', 'no', false);
  PERFORM public.via_submit('speak_up', 'founder_placement', NULL,
    'My founder keeps changing my role every week.', 'awareness', 'reviewers', 'prefer_hr', false);
  PERFORM public.via_submit('speak_up', 'founder_placement', NULL,
    'My founder keeps changing my role every week.', 'awareness', 'hr_only', 'prefer_hr', false);
  -- Routine + yes: no signal either.
  PERFORM public.via_submit('idea', 'training', NULL,
    'Add a recorded version of every live session.', 'consider', 'reviewers', 'yes', false);
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.ews_flags;
  PERFORM tst.check(n = 1, 'no extra flag for no / prefer_hr / routine');
  SELECT count(*) INTO n FROM public.action_queue_items;
  PERFORM tst.check(n = 1, 'no extra queue item for no / prefer_hr / routine');
  RAISE NOTICE 'PASS signal_only_when_contact_yes';
END $$;
ROLLBACK;

-- signal_without_facilitator -------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; q record; n int;
BEGIN
  PERFORM tst.login('C');
  SELECT * INTO r FROM public.via_submit('speak_up', 'workload_hours', NULL,
    'I am doing two people''s work since last month.', 'look_into', 'reviewers', 'yes', false);
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.action_queue_items;
  PERFORM tst.check(n = 1, 'queue item created without facilitator');
  SELECT * INTO q FROM public.action_queue_items;
  PERFORM tst.check(q.assignee_id IS NULL, 'assignee null when cohort has no facilitator');
  PERFORM tst.check(q.trainee_id = tst.trainee('C'), 'queue item for C');
  SELECT count(*) INTO n FROM public.ews_flags WHERE trainee_id = tst.trainee('C') AND score = 12;
  PERFORM tst.check(n = 1, 'flag created for C');
  RAISE NOTICE 'PASS signal_without_facilitator';
END $$;
ROLLBACK;

-- hr_only_never_signals ----------------------------------------------------------------
-- hr_only + contact yes + retention risk must create no staff-visible EWS rows,
-- so a manager cannot join back to the hidden identity.
BEGIN;
DO $$
DECLARE r record; s record; n int;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('speak_up', 'pay_benefits', NULL,
    'My allowance has been late for two months now.', 'look_into', 'hr_only', 'yes', false);
  PERFORM tst.logout();
  SELECT * INTO s FROM public.via_submissions WHERE id = r.id;
  PERFORM tst.check(s.triage_level = 'retention_risk', 'hr_only item is retention_risk');
  PERFORM tst.check(s.ews_flag_id IS NULL AND s.queue_item_id IS NULL, 'hr_only stores no signal ids');
  SELECT count(*) INTO n FROM public.ews_flags;
  PERFORM tst.check(n = 0, 'hr_only creates no ews_flags row');
  SELECT count(*) INTO n FROM public.action_queue_items;
  PERFORM tst.check(n = 0, 'hr_only creates no action_queue_items row');

  PERFORM tst.login('manager');
  -- Join by stored ids.
  SELECT count(*) INTO n
    FROM public.via_submissions vs
    JOIN public.ews_flags f ON f.id = vs.ews_flag_id
   WHERE vs.id = r.id;
  PERFORM tst.check(n = 0, 'manager: no flag joined by ews_flag_id');
  SELECT count(*) INTO n
    FROM public.via_submissions vs
    JOIN public.action_queue_items q ON q.id = vs.queue_item_id
   WHERE vs.id = r.id;
  PERFORM tst.check(n = 0, 'manager: no queue item joined by queue_item_id');
  -- Join by timing (any flag / queue row created alongside the submission).
  SELECT count(*) INTO n
    FROM public.via_submissions vs
    JOIN public.ews_flags f ON abs(extract(epoch FROM f.created_at - vs.created_at)) < 3600
   WHERE vs.id = r.id;
  PERFORM tst.check(n = 0, 'manager: no flag matched by created_at');
  SELECT count(*) INTO n
    FROM public.via_submissions vs
    JOIN public.action_queue_items q ON abs(extract(epoch FROM q.created_at - vs.created_at)) < 3600
   WHERE vs.id = r.id;
  PERFORM tst.check(n = 0, 'manager: no queue item matched by created_at');
  -- Any VIA-tagged EWS row for any trainee.
  SELECT count(*) INTO n FROM public.ews_flags WHERE 'VIA: Retention Risk' = ANY (reasons);
  PERFORM tst.check(n = 0, 'manager: no VIA flag rows at all');
  SELECT count(*) INTO n FROM public.action_queue_items WHERE item_type = 'via_check_in';
  PERFORM tst.check(n = 0, 'manager: no via_check_in rows at all');
  SELECT count(*) INTO n FROM public.via_identities WHERE submission_id = r.id;
  PERFORM tst.check(n = 0, 'manager: hr_only identity still hidden');
  PERFORM tst.logout();

  -- Defence in depth: calling the internal signal directly is also a no-op.
  PERFORM public.via_raise_signal(r.id);
  SELECT count(*) INTO n FROM public.ews_flags;
  PERFORM tst.check(n = 0, 'via_raise_signal ignores hr_only');
  RAISE NOTICE 'PASS hr_only_never_signals';
END $$;
ROLLBACK;

-- rls_trainee_isolation --------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; n int;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('speak_up', 'pay_benefits', NULL,
    'My allowance has been late for two months now.', 'awareness', 'reviewers', 'yes', false);
  -- Even the submitter cannot read the table directly (only via via_my_submissions in part 2).
  SELECT count(*) INTO n FROM public.via_submissions;
  PERFORM tst.check(n = 0, 'submitter reads 0 rows directly');
  SELECT count(*) INTO n FROM public.via_identities;
  PERFORM tst.check(n = 0, 'submitter reads 0 identity rows directly');
  PERFORM tst.logout();

  PERFORM tst.login('B');
  SELECT count(*) INTO n FROM public.via_submissions;
  PERFORM tst.check(n = 0, 'B sees 0 submissions');
  SELECT count(*) INTO n FROM public.via_identities;
  PERFORM tst.check(n = 0, 'B sees 0 identities');
  SELECT count(*) INTO n FROM public.via_learner_seen;
  PERFORM tst.check(n = 0, 'B sees 0 seen rows');
  SELECT count(*) INTO n FROM public.ews_flags;
  PERFORM tst.check(n = 0, 'B cannot see ews flags');
  SELECT count(*) INTO n FROM public.action_queue_items;
  PERFORM tst.check(n = 0, 'B cannot see queue items');
  PERFORM tst.expect_error('direct insert into via_submissions', $q$
    INSERT INTO public.via_submissions (pathway, category, details, intent, visibility, contact_ok, triage_level, due_at)
    VALUES ('idea', 'tools', 'A perfectly valid details text.', 'consider', 'reviewers', 'no', 'routine', now()) $q$);
  PERFORM tst.expect_error('direct insert into via_identities', format(
    'INSERT INTO public.via_identities (submission_id, trainee_id) VALUES (%L, %L)', r.id, tst.trainee('B')));
  PERFORM tst.expect_error('direct insert into via_learner_seen', format(
    'INSERT INTO public.via_learner_seen (trainee_id) VALUES (%L)', tst.trainee('B')));
  PERFORM tst.expect_error('direct update of via_submissions', $q$ UPDATE public.via_submissions SET status = 'closed' $q$);
  PERFORM tst.expect_error('direct delete of via_identities', $q$ DELETE FROM public.via_identities $q$);
  PERFORM tst.expect_error('trainee calling via_raise_signal', format(
    'SELECT public.via_raise_signal(%L)', r.id));
  PERFORM tst.logout();

  -- Reviewers cannot write directly either.
  PERFORM tst.login('admin');
  PERFORM tst.expect_error('admin direct update', $q$ UPDATE public.via_submissions SET status = 'closed' $q$);
  PERFORM tst.expect_error('admin direct delete', $q$ DELETE FROM public.via_submissions $q$);
  PERFORM tst.expect_error('admin direct identity insert', format(
    'INSERT INTO public.via_identities (submission_id, trainee_id) VALUES (%L, %L)', gen_random_uuid(), tst.trainee('B')));
  PERFORM tst.expect_error('admin calling via_raise_signal', format(
    'SELECT public.via_raise_signal(%L)', r.id));
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.via_submissions WHERE status = 'new';
  PERFORM tst.check(n = 1, 'submission untouched by direct writes');
  RAISE NOTICE 'PASS rls_trainee_isolation';
END $$;
ROLLBACK;

-- anon role has no access --------------------------------------------------------------
BEGIN;
DO $$
BEGIN
  PERFORM set_config('test.uid', '', true);
  EXECUTE 'SET LOCAL ROLE anon';
  PERFORM tst.expect_error('anon select via_submissions', 'SELECT count(*) FROM public.via_submissions');
  PERFORM tst.expect_error('anon select via_identities', 'SELECT count(*) FROM public.via_identities');
  PERFORM tst.expect_error('anon via_submit', $q$ SELECT public.via_submit('idea', 'tools', NULL,
    'There is never enough parking near the office.', 'consider', 'reviewers', 'no', false) $q$);
  PERFORM tst.expect_error('anon is_via_reviewer', 'SELECT public.is_via_reviewer()');
  EXECUTE 'SET LOCAL ROLE postgres';
  RAISE NOTICE 'PASS anon_no_access';
END $$;
ROLLBACK;

-- rls_hr_only_identity -------------------------------------------------------------------
BEGIN;
DO $$
DECLARE r_hr record; r_rev record; n int; v_trainee uuid;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r_hr FROM public.via_submit('speak_up', 'growth_training', NULL,
    'I would like more feedback on my progress.', 'consider', 'hr_only', 'no', false);
  SELECT * INTO r_rev FROM public.via_submit('shoutout', 'trainer', 'Coach Ben',
    'Ben stayed late to help me with my demo.', 'awareness', 'reviewers', 'yes', true);
  PERFORM tst.logout();

  PERFORM tst.login('manager');
  PERFORM tst.check(public.is_via_reviewer() AND NOT public.is_via_admin(), 'manager is reviewer, not admin');
  SELECT count(*) INTO n FROM public.via_submissions WHERE id = r_hr.id;
  PERFORM tst.check(n = 1, 'manager sees hr_only submission');
  SELECT count(*) INTO n FROM public.via_identities WHERE submission_id = r_hr.id;
  PERFORM tst.check(n = 0, 'manager cannot see hr_only identity');
  SELECT count(*) INTO n FROM public.via_identities;
  PERFORM tst.check(n = 1, 'manager sees only the reviewers identity');
  SELECT trainee_id INTO v_trainee FROM public.via_identities WHERE submission_id = r_rev.id;
  PERFORM tst.check(v_trainee = tst.trainee('A'), 'manager sees reviewers identity');
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  PERFORM tst.check(public.is_via_reviewer() AND public.is_via_admin(), 'admin is reviewer and admin');
  SELECT count(*) INTO n FROM public.via_identities WHERE submission_id = r_hr.id;
  PERFORM tst.check(n = 1, 'admin sees hr_only identity');
  SELECT count(*) INTO n FROM public.via_submissions;
  PERFORM tst.check(n = 2, 'admin sees both submissions');
  PERFORM tst.logout();
  RAISE NOTICE 'PASS rls_hr_only_identity';
END $$;
ROLLBACK;

-- rls_facilitator_blocked -------------------------------------------------------------------
BEGIN;
DO $$
DECLARE n int;
BEGIN
  PERFORM tst.login('A');
  PERFORM public.via_submit('speak_up', 'pay_benefits', NULL,
    'My allowance has been late for two months now.', 'awareness', 'reviewers', 'yes', false);
  PERFORM tst.logout();

  PERFORM tst.login('fac');
  PERFORM tst.check(NOT public.is_via_reviewer() AND NOT public.is_via_admin(), 'facilitator is not a reviewer');
  SELECT count(*) INTO n FROM public.via_submissions;
  PERFORM tst.check(n = 0, 'facilitator sees 0 submissions');
  SELECT count(*) INTO n FROM public.via_identities;
  PERFORM tst.check(n = 0, 'facilitator sees 0 identities');
  -- The facilitator does see the EWS signal (staff-only tables).
  SELECT count(*) INTO n FROM public.action_queue_items WHERE item_type = 'via_check_in';
  PERFORM tst.check(n = 1, 'facilitator sees the via_check_in queue item');
  SELECT count(*) INTO n FROM public.ews_flags;
  PERFORM tst.check(n = 1, 'facilitator sees the ews flag');
  PERFORM tst.logout();
  RAISE NOTICE 'PASS rls_facilitator_blocked';
END $$;
ROLLBACK;

-- submit_trims_whitespace ------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('shoutout', 'trainer', E'\n Coach Ben\t\r\n',
    E'\r\n\tBen stayed late to help me with my demo.\n\n', 'awareness', 'reviewers', 'no', false);
  PERFORM tst.logout();
  SELECT * INTO s FROM public.via_submissions WHERE id = r.id;
  PERFORM tst.check(s.about = 'Coach Ben', 'about stored without tab/CR/LF padding: ' || s.about);
  PERFORM tst.check(s.details = 'Ben stayed late to help me with my demo.',
    'details stored without tab/CR/LF padding');
  RAISE NOTICE 'PASS submit_trims_whitespace';
END $$;
ROLLBACK;
