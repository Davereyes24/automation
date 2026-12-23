-- VIA part 2: via_review (validation, timestamps, XP, EWS signal) and the
-- learner functions via_my_submissions / via_mark_seen / via_my_unseen_count.
-- Each test runs in its own transaction and is rolled back.
\set ON_ERROR_STOP 1
SET client_min_messages = notice;

-- Run p_sql and require it to raise with exactly SQLSTATE p_state.
CREATE OR REPLACE FUNCTION tst.expect_state(p_label text, p_state text, p_sql text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_state text;
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    v_state := SQLSTATE;
    IF v_state <> p_state THEN
      RAISE EXCEPTION 'expected SQLSTATE % for "%", got %: %', p_state, p_label, v_state, SQLERRM;
    END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'expected an error (SQLSTATE %) but none was raised: %', p_state, p_label;
END $$;
GRANT EXECUTE ON FUNCTION tst.expect_state(text, text, text) TO anon, authenticated;

-- Review helper: build the via_review call text for expect_state.
CREATE OR REPLACE FUNCTION tst.review_sql(p_id uuid, p_patch text)
RETURNS text LANGUAGE sql IMMUTABLE AS
$$ SELECT format('SELECT public.via_review(%L, %L::jsonb)', p_id, p_patch) $$;
GRANT EXECUTE ON FUNCTION tst.review_sql(uuid, text) TO anon, authenticated;

-- review_requires_reviewer -----------------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.expect_state('trainee A reviews own item', '42501',
    tst.review_sql(r.id, '{"status":"under_review"}'));
  PERFORM tst.logout();

  PERFORM tst.login('B');
  PERFORM tst.expect_state('trainee B reviews', '42501', tst.review_sql(r.id, '{"status":"under_review"}'));
  PERFORM tst.logout();

  PERFORM tst.login('fac');
  PERFORM tst.expect_state('facilitator reviews', '42501', tst.review_sql(r.id, '{"status":"under_review"}'));
  PERFORM tst.logout();

  SELECT * INTO s FROM public.via_submissions WHERE id = r.id;
  PERFORM tst.check(s.status = 'new', 'non-reviewers changed nothing');

  PERFORM tst.login('manager');
  SELECT * INTO s FROM public.via_review(r.id, '{"status":"under_review"}');
  PERFORM tst.check(s.status = 'under_review', 'manager can review');
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r.id, '{"summary":"Template library request"}');
  PERFORM tst.check(s.summary = 'Template library request', 'admin can review');
  PERFORM tst.expect_state('missing item', 'P0002',
    tst.review_sql(gen_random_uuid(), '{"status":"under_review"}'));
  PERFORM tst.logout();

  -- anon has no EXECUTE on any part-2 function.
  PERFORM set_config('test.uid', '', true);
  EXECUTE 'SET LOCAL ROLE anon';
  PERFORM tst.expect_state('anon via_review', '42501', tst.review_sql(r.id, '{"status":"closed"}'));
  PERFORM tst.expect_state('anon via_my_submissions', '42501', 'SELECT * FROM public.via_my_submissions()');
  PERFORM tst.expect_state('anon via_mark_seen', '42501', 'SELECT public.via_mark_seen()');
  PERFORM tst.expect_state('anon via_my_unseen_count', '42501', 'SELECT public.via_my_unseen_count()');
  EXECUTE 'SET LOCAL ROLE postgres';
  RAISE NOTICE 'PASS review_requires_reviewer';
END $$;
ROLLBACK;

-- patch_validation ----------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  PERFORM tst.expect_state('unknown key', '22023', tst.review_sql(r.id, '{"status":"under_review","pathway":"shoutout"}'));
  PERFORM tst.expect_state('internal key', '22023', tst.review_sql(r.id, '{"xp_awarded_at":"2026-01-01"}'));
  PERFORM tst.expect_state('patch not an object', '22023', tst.review_sql(r.id, '["status"]'));
  PERFORM tst.expect_state('bad status', '22023', tst.review_sql(r.id, '{"status":"archived"}'));
  PERFORM tst.expect_state('null status', '22023', tst.review_sql(r.id, '{"status":null}'));
  PERFORM tst.expect_state('bad triage', '22023', tst.review_sql(r.id, '{"triage_level":"urgent"}'));
  PERFORM tst.expect_state('null triage', '22023', tst.review_sql(r.id, '{"triage_level":null}'));
  PERFORM tst.expect_state('bad disposition', '22023', tst.review_sql(r.id, '{"disposition":"maybe"}'));
  PERFORM tst.expect_state('non-boolean acknowledged', '22023', tst.review_sql(r.id, '{"acknowledged":"yes"}'));
  PERFORM tst.expect_state('numeric summary', '22023', tst.review_sql(r.id, '{"summary":12}'));
  PERFORM tst.expect_state('bad target_date', '22023', tst.review_sql(r.id, '{"target_date":"next week"}'));
  PERFORM tst.expect_state('infinity target_date', '22023', tst.review_sql(r.id, '{"target_date":"infinity"}'));
  PERFORM tst.expect_state('timestamp target_date', '22023', tst.review_sql(r.id, '{"target_date":"2026-12-01 10:00"}'));
  PERFORM tst.expect_state('bad owner uuid', '22023', tst.review_sql(r.id, '{"owner_id":"not-a-uuid"}'));
  SELECT * INTO s FROM public.via_review(r.id, '{"target_date":"2026-12-01","next_step":"Ask L&D"}');
  PERFORM tst.check(s.target_date = '2026-12-01' AND s.next_step = 'Ask L&D', 'valid patch applied');
  SELECT * INTO s FROM public.via_review(r.id, '{"target_date":null,"next_step":"  "}');
  PERFORM tst.check(s.target_date IS NULL AND s.next_step IS NULL, 'null / blank clear fields');
  PERFORM tst.logout();
  RAISE NOTICE 'PASS patch_validation';
END $$;
ROLLBACK;

-- not_pursued_needs_reason ----------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  PERFORM tst.expect_state('not_pursued without reason', '22023',
    tst.review_sql(r.id, '{"disposition":"not_pursued"}'));
  PERFORM tst.expect_state('not_pursued with blank reason', '22023',
    tst.review_sql(r.id, '{"disposition":"not_pursued","disposition_reason":"   "}'));
  SELECT * INTO s FROM public.via_review(r.id,
    '{"disposition":"not_pursued","disposition_reason":"Already covered by the LMS."}');
  PERFORM tst.check(s.disposition = 'not_pursued', 'not_pursued with reason saved');
  PERFORM tst.check(s.disposition_reason = 'Already covered by the LMS.', 'reason saved');
  PERFORM tst.expect_state('clearing reason on not_pursued', '22023',
    tst.review_sql(r.id, '{"disposition_reason":null}'));
  PERFORM tst.logout();
  RAISE NOTICE 'PASS not_pursued_needs_reason';
END $$;
ROLLBACK;

-- close_needs_disposition -------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  PERFORM tst.expect_state('close without disposition', '22023', tst.review_sql(r.id, '{"status":"closed"}'));
  SELECT * INTO s FROM public.via_review(r.id, '{"status":"closed","disposition":"for_awareness"}');
  PERFORM tst.check(s.status = 'closed' AND s.disposition = 'for_awareness', 'close with disposition');
  PERFORM tst.expect_state('clear disposition on closed item', '22023', tst.review_sql(r.id, '{"disposition":null}'));
  PERFORM tst.logout();
  RAISE NOTICE 'PASS close_needs_disposition';
END $$;
ROLLBACK;

-- owner_must_be_reviewer ----------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  PERFORM tst.expect_state('facilitator owner', '22023',
    tst.review_sql(r.id, format('{"owner_id":"%s"}', tst.profile('fac'))));
  PERFORM tst.expect_state('unknown profile owner', '22023',
    tst.review_sql(r.id, format('{"owner_id":"%s"}', gen_random_uuid())));
  -- A user id is not a profile id.
  PERFORM tst.expect_state('user id instead of profile id', '22023',
    tst.review_sql(r.id, format('{"owner_id":"%s"}', tst.uid('manager'))));
  SELECT * INTO s FROM public.via_review(r.id, format('{"owner_id":"%s"}', tst.profile('manager'))::jsonb);
  PERFORM tst.check(s.owner_id = tst.profile('manager'), 'manager profile can own');
  SELECT * INTO s FROM public.via_review(r.id, format('{"owner_id":"%s"}', tst.profile('admin'))::jsonb);
  PERFORM tst.check(s.owner_id = tst.profile('admin'), 'admin profile can own');
  SELECT * INTO s FROM public.via_review(r.id, '{"owner_id":null}');
  PERFORM tst.check(s.owner_id IS NULL, 'null owner unassigns');
  PERFORM tst.logout();
  RAISE NOTICE 'PASS owner_must_be_reviewer';
END $$;
ROLLBACK;

-- timestamps --------------------------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; r2 record; s record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  SELECT * INTO r2 FROM public.via_submit('idea', 'training', NULL,
    'Add a recorded version of every live session.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  -- Internal-only edits do not count as a learner-visible update.
  SELECT * INTO s FROM public.via_review(r.id, '{"summary":"Templates","next_step":"Ask L&D"}');
  PERFORM tst.check(s.last_update_at IS NULL, 'summary/next_step do not set last_update_at');
  PERFORM tst.check(s.acknowledged_at IS NULL, 'summary does not acknowledge');
  SELECT * INTO s FROM public.via_review(r.id, '{"reply":"   "}');
  PERFORM tst.check(s.reply IS NULL AND s.acknowledged_at IS NULL AND s.last_update_at IS NULL,
    'blank reply is no reply');

  -- First reply acknowledges and updates.
  SELECT * INTO s FROM public.via_review(r.id, '{"reply":"Thanks, we are looking into it."}');
  PERFORM tst.check(s.acknowledged_at = now(), 'reply sets acknowledged_at');
  PERFORM tst.check(s.last_update_at = now(), 'reply sets last_update_at');

  -- A later reply keeps the first acknowledgement time.
  PERFORM tst.logout();
  UPDATE public.via_submissions SET acknowledged_at = '2001-01-01', last_update_at = '2000-01-01' WHERE id = r.id;
  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r.id, '{"reply":"Update: L&D agreed."}');
  PERFORM tst.check(s.acknowledged_at = '2001-01-01', 'second reply keeps acknowledged_at');
  PERFORM tst.check(s.last_update_at = now(), 'changed reply bumps last_update_at');

  -- Same reply again is not a change.
  PERFORM tst.logout();
  UPDATE public.via_submissions SET last_update_at = '2000-01-01' WHERE id = r.id;
  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r.id, '{"reply":"Update: L&D agreed."}');
  PERFORM tst.check(s.last_update_at = '2000-01-01', 'unchanged reply keeps last_update_at');

  -- Explicit acknowledge sets acknowledged_at only.
  SELECT * INTO s FROM public.via_review(r2.id, '{"acknowledged":false}');
  PERFORM tst.check(s.acknowledged_at IS NULL, 'acknowledged false does nothing');
  SELECT * INTO s FROM public.via_review(r2.id, '{"acknowledged":true}');
  PERFORM tst.check(s.acknowledged_at = now(), 'acknowledged true sets acknowledged_at');
  PERFORM tst.check(s.last_update_at IS NULL, 'acknowledge alone does not set last_update_at');

  -- Status and disposition changes bump last_update_at.
  SELECT * INTO s FROM public.via_review(r2.id, '{"status":"under_review"}');
  PERFORM tst.check(s.last_update_at = now(), 'status change sets last_update_at');
  PERFORM tst.logout();
  UPDATE public.via_submissions SET last_update_at = '2000-01-01' WHERE id = r2.id;
  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r2.id, '{"status":"under_review"}');
  PERFORM tst.check(s.last_update_at = '2000-01-01', 'same status keeps last_update_at');
  SELECT * INTO s FROM public.via_review(r2.id, '{"disposition":"under_consideration"}');
  PERFORM tst.check(s.last_update_at = now(), 'disposition change sets last_update_at');
  PERFORM tst.check(s.closed_at IS NULL, 'not closed yet');

  -- Closing sets closed_at; reopening clears it.
  SELECT * INTO s FROM public.via_review(r2.id, '{"status":"closed","disposition":"for_awareness"}');
  PERFORM tst.check(s.closed_at = now(), 'closing sets closed_at');
  SELECT * INTO s FROM public.via_review(r2.id, '{"status":"under_review"}');
  PERFORM tst.check(s.closed_at IS NULL, 'reopening clears closed_at');
  PERFORM tst.logout();
  RAISE NOTICE 'PASS timestamps';
END $$;
ROLLBACK;

-- xp_once ---------------------------------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; s record; e record; n int; v_xp int; v_before int;
BEGIN
  SELECT xp INTO v_before FROM public.trainees WHERE id = tst.trainee('A');
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('shoutout', 'trainer', 'Coach Ben',
    'Ben stayed late to help me with my demo.', 'awareness', 'reviewers', 'no', true);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r.id, '{"disposition":"for_awareness"}');
  PERFORM tst.check(s.xp_awarded_at = now(), 'xp_awarded_at set');
  SELECT * INTO s FROM public.via_review(r.id, '{"disposition":"for_awareness"}');
  PERFORM tst.logout();
  PERFORM tst.login('manager');
  SELECT * INTO s FROM public.via_review(r.id, '{"disposition":"implemented"}');
  PERFORM tst.logout();

  SELECT count(*) INTO n FROM public.xp_events WHERE trainee_id = tst.trainee('A');
  PERFORM tst.check(n = 1, 'exactly one xp_events row, got ' || n);
  SELECT * INTO e FROM public.xp_events WHERE trainee_id = tst.trainee('A');
  PERFORM tst.check(e.action = 'via_shoutout', 'action via_shoutout');
  PERFORM tst.check(e.xp = 30, 'xp 30');
  PERFORM tst.check(e.source_key = 'via:' || r.id, 'source_key via:<id>');
  SELECT xp INTO v_xp FROM public.trainees WHERE id = tst.trainee('A');
  PERFORM tst.check(v_xp = v_before + 30, 'trainee xp up by exactly 30');

  -- Second tab: xp_awarded_at not seen yet, but the xp_events row exists.
  UPDATE public.via_submissions SET xp_awarded_at = NULL WHERE id = r.id;
  PERFORM tst.login('admin');
  PERFORM public.via_review(r.id, '{"disposition":"for_awareness"}');
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.xp_events WHERE trainee_id = tst.trainee('A');
  PERFORM tst.check(n = 1, 'source_key conflict adds no second row');
  SELECT xp INTO v_xp FROM public.trainees WHERE id = tst.trainee('A');
  PERFORM tst.check(v_xp = v_before + 30, 'trainee xp unchanged on conflict');
  RAISE NOTICE 'PASS xp_once';
END $$;
ROLLBACK;

-- xp_rules ----------------------------------------------------------------------------------------
BEGIN;
DO $$
DECLARE r_idea record; r_su record; r_anon record; r_np record; s record; n int; v_xp int; v_before int;
BEGIN
  SELECT xp INTO v_before FROM public.trainees WHERE id = tst.trainee('A');
  PERFORM tst.login('A');
  SELECT * INTO r_idea FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', true);
  SELECT * INTO r_su FROM public.via_submit('speak_up', 'tools_systems', NULL,
    'The laptop image keeps losing my settings.', 'consider', 'reviewers', 'no', false);
  SELECT * INTO r_anon FROM public.via_submit('speak_up', 'tools_systems', NULL,
    'The laptop image keeps losing my settings.', 'consider', 'anonymous', NULL, false);
  SELECT * INTO r_np FROM public.via_submit('shoutout', 'fellow_doer', 'Dana',
    'Dana covered my shift when I was sick.', 'awareness', 'hr_only', 'no', false);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r_idea.id, '{"disposition":"under_consideration"}');
  PERFORM tst.check(s.xp_awarded_at IS NULL, 'idea under_consideration: no XP');
  SELECT count(*) INTO n FROM public.xp_events;
  PERFORM tst.check(n = 0, 'no xp_events yet');

  SELECT * INTO s FROM public.via_review(r_idea.id, '{"disposition":"implemented"}');
  PERFORM tst.check(s.xp_awarded_at IS NOT NULL, 'idea implemented: XP');
  SELECT count(*) INTO n FROM public.xp_events WHERE action = 'via_idea' AND source_key = 'via:' || r_idea.id;
  PERFORM tst.check(n = 1, 'via_idea event');

  -- Never reversed.
  SELECT * INTO s FROM public.via_review(r_idea.id,
    '{"disposition":"not_pursued","disposition_reason":"Budget moved."}');
  PERFORM tst.check(s.xp_awarded_at IS NOT NULL, 'xp_awarded_at kept after downgrade');

  SELECT * INTO s FROM public.via_review(r_su.id, '{"disposition":"implemented"}');
  PERFORM tst.check(s.xp_awarded_at IS NULL, 'speak_up never earns XP');
  SELECT * INTO s FROM public.via_review(r_anon.id, '{"disposition":"implemented"}');
  PERFORM tst.check(s.xp_awarded_at IS NULL, 'anonymous never earns XP');
  SELECT * INTO s FROM public.via_review(r_np.id,
    '{"disposition":"not_pursued","disposition_reason":"Duplicate of VIA-0001."}');
  PERFORM tst.check(s.xp_awarded_at IS NULL, 'shoutout not_pursued: no XP');
  PERFORM tst.logout();

  SELECT count(*) INTO n FROM public.xp_events;
  PERFORM tst.check(n = 1, 'only the idea earned XP, got ' || n);
  SELECT count(*) INTO n FROM public.xp_events WHERE trainee_id = tst.trainee('A');
  PERFORM tst.check(n = 1, 'xp event belongs to A');
  SELECT xp INTO v_xp FROM public.trainees WHERE id = tst.trainee('A');
  PERFORM tst.check(v_xp = v_before + 30, 'A xp +30 once');
  RAISE NOTICE 'PASS xp_rules';
END $$;
ROLLBACK;

-- triage_upgrade_raises_signal ----------------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; r_hr record; r_no record; s record; n int;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('idea', 'training', NULL,
    'Add a recorded version of every live session.', 'consider', 'reviewers', 'yes', false);
  SELECT * INTO r_hr FROM public.via_submit('speak_up', 'growth_training', NULL,
    'I would like more feedback on my progress.', 'consider', 'hr_only', 'yes', false);
  SELECT * INTO r_no FROM public.via_submit('speak_up', 'growth_training', NULL,
    'I would like more feedback on my progress.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.ews_flags;
  PERFORM tst.check(n = 0, 'routine items raise no signal');

  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r.id, '{"triage_level":"retention_risk"}');
  PERFORM tst.check(s.triage_level = 'retention_risk', 'triage upgraded');
  PERFORM tst.check(s.ews_flag_id IS NOT NULL AND s.queue_item_id IS NOT NULL, 'returned row carries signal ids');
  SELECT * INTO s FROM public.via_review(r.id, '{"triage_level":"retention_risk"}');
  SELECT * INTO s FROM public.via_review(r.id, '{"status":"under_review"}');
  PERFORM tst.logout();

  SELECT count(*) INTO n FROM public.ews_flags WHERE trainee_id = tst.trainee('A');
  PERFORM tst.check(n = 1, 'exactly one flag after repeated saves, got ' || n);
  SELECT count(*) INTO n FROM public.action_queue_items WHERE item_type = 'via_check_in';
  PERFORM tst.check(n = 1, 'exactly one queue item after repeated saves, got ' || n);
  SELECT count(*) INTO n FROM public.via_submissions vs
    JOIN public.ews_flags f ON f.id = vs.ews_flag_id
    JOIN public.action_queue_items q ON q.id = vs.queue_item_id
   WHERE vs.id = r.id AND q.ews_flag_id = f.id;
  PERFORM tst.check(n = 1, 'submission linked to its flag and queue item');

  -- hr_only + contact yes escalated: still no staff-visible rows.
  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r_hr.id, '{"triage_level":"retention_risk"}');
  PERFORM tst.check(s.ews_flag_id IS NULL AND s.queue_item_id IS NULL, 'hr_only escalation stores no signal');
  -- contact no escalated: no signal.
  SELECT * INTO s FROM public.via_review(r_no.id, '{"triage_level":"retention_risk"}');
  PERFORM tst.check(s.ews_flag_id IS NULL, 'contact no escalation stores no signal');
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.ews_flags;
  PERFORM tst.check(n = 1, 'hr_only / contact no escalation adds no ews_flags row');
  SELECT count(*) INTO n FROM public.action_queue_items;
  PERFORM tst.check(n = 1, 'hr_only / contact no escalation adds no action_queue_items row');
  RAISE NOTICE 'PASS triage_upgrade_raises_signal';
END $$;
ROLLBACK;

-- close_resolves_signal ---------------------------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; r_other record; s record; f record; q record; n int;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('speak_up', 'founder_placement', NULL,
    'My founder keeps changing my role every week.', 'awareness', 'reviewers', 'yes', false);
  PERFORM tst.logout();
  PERFORM tst.login('C');
  SELECT * INTO r_other FROM public.via_submit('speak_up', 'workload_hours', NULL,
    'I am doing two people''s work since last month.', 'look_into', 'reviewers', 'yes', false);
  PERFORM tst.logout();

  PERFORM tst.login('manager');
  SELECT * INTO s FROM public.via_review(r.id,
    '{"status":"closed","disposition":"referred","reply":"Passed to placements."}');
  PERFORM tst.logout();

  SELECT * INTO f FROM public.ews_flags WHERE id = s.ews_flag_id;
  PERFORM tst.check(f.resolved, 'linked flag resolved');
  SELECT * INTO q FROM public.action_queue_items WHERE id = s.queue_item_id;
  PERFORM tst.check(q.status = 'done', 'linked queue item done');
  -- Other trainees' signals untouched.
  SELECT count(*) INTO n FROM public.ews_flags WHERE trainee_id = tst.trainee('C') AND NOT resolved;
  PERFORM tst.check(n = 1, 'other flag still open');
  SELECT count(*) INTO n FROM public.action_queue_items WHERE trainee_id = tst.trainee('C') AND status = 'open';
  PERFORM tst.check(n = 1, 'other queue item still open');
  -- A closed retention-risk item raises no new signal on later saves.
  PERFORM tst.login('admin');
  PERFORM public.via_review(r.id, '{"summary":"Closed after referral"}');
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.ews_flags WHERE trainee_id = tst.trainee('A');
  PERFORM tst.check(n = 1, 'no new flag after closing');
  RAISE NOTICE 'PASS close_resolves_signal';
END $$;
ROLLBACK;

-- my_submissions_scope ----------------------------------------------------------------------------------
BEGIN;
DO $$
DECLARE r_sh record; r_hr record; r_anon record; r_c record; m record; n int; v_keys text[];
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r_sh FROM public.via_submit('shoutout', 'trainer', 'Coach Ben',
    'Ben stayed late to help me with my demo.', 'awareness', 'reviewers', 'yes', true);
  SELECT * INTO r_hr FROM public.via_submit('speak_up', 'pay_benefits', NULL,
    'My allowance has been late for two months now.', 'look_into', 'hr_only', 'no', false);
  SELECT * INTO r_anon FROM public.via_submit('speak_up', 'workload_hours', NULL,
    'Shifts keep getting extended without notice.', 'look_into', 'anonymous', NULL, false);
  PERFORM tst.logout();
  PERFORM tst.login('C');
  SELECT * INTO r_c FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  PERFORM public.via_review(r_sh.id, format(
    '{"summary":"Internal note","next_step":"Tell Ben","committee_decision":"Approved","target_date":"2026-12-01","owner_id":"%s","disposition":"for_awareness","reply":"Thank you!"}',
    tst.profile('admin'))::jsonb);
  PERFORM tst.logout();

  PERFORM tst.login('A');
  SELECT count(*) INTO n FROM public.via_my_submissions();
  PERFORM tst.check(n = 2, 'A sees own 2 identified items, got ' || n);
  SELECT count(*) INTO n FROM public.via_my_submissions() WHERE id IN (r_sh.id, r_hr.id);
  PERFORM tst.check(n = 2, 'A sees the shoutout and hr_only item');
  SELECT count(*) INTO n FROM public.via_my_submissions() WHERE id IN (r_anon.id, r_c.id);
  PERFORM tst.check(n = 0, 'A does not see anonymous or other trainees items');

  SELECT * INTO m FROM public.via_my_submissions() WHERE id = r_sh.id;
  PERFORM tst.check(m.via_code = r_sh.via_code AND m.pathway = 'shoutout' AND m.category = 'trainer',
    'code / pathway / category');
  PERFORM tst.check(m.about = 'Coach Ben', 'about returned');
  PERFORM tst.check(m.details = 'Ben stayed late to help me with my demo.', 'details returned');
  PERFORM tst.check(m.disposition = 'for_awareness' AND m.reply = 'Thank you!', 'outcome and reply returned');
  PERFORM tst.check(m.last_update_at IS NOT NULL AND m.xp_awarded_at IS NOT NULL, 'last_update_at / xp_awarded_at');

  SELECT array_agg(k ORDER BY k) INTO v_keys
    FROM (SELECT to_jsonb(x) AS j FROM public.via_my_submissions() x LIMIT 1) t, jsonb_object_keys(t.j) k;
  PERFORM tst.check(v_keys = ARRAY['about','category','created_at','details','disposition','disposition_reason',
      'id','last_update_at','pathway','reply','status','via_code','xp_awarded_at'],
    'exact trainee-safe column set: ' || array_to_string(v_keys, ','));
  -- Newest first.
  SELECT count(*) INTO n FROM (
    SELECT created_at, lag(created_at) OVER () AS prev FROM public.via_my_submissions()) t
   WHERE prev IS NOT NULL AND created_at > prev;
  PERFORM tst.check(n = 0, 'ordered newest first');
  PERFORM tst.logout();

  PERFORM tst.login('B');
  SELECT count(*) INTO n FROM public.via_my_submissions();
  PERFORM tst.check(n = 0, 'B sees 0 rows');
  PERFORM tst.logout();
  PERFORM tst.login('admin');
  SELECT count(*) INTO n FROM public.via_my_submissions();
  PERFORM tst.check(n = 0, 'non-trainee sees 0 rows');
  PERFORM tst.logout();
  RAISE NOTICE 'PASS my_submissions_scope';
END $$;
ROLLBACK;

-- unseen_count --------------------------------------------------------------------------------------------
BEGIN;
DO $$
DECLARE r record; r2 record; n int;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  SELECT * INTO r2 FROM public.via_submit('idea', 'training', NULL,
    'Add a recorded version of every live session.', 'consider', 'reviewers', 'no', false);
  PERFORM tst.check(public.via_my_unseen_count() = 0, 'no updates yet');
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  PERFORM public.via_review(r.id, '{"reply":"Thanks, we are looking into it."}');
  PERFORM tst.logout();

  PERFORM tst.login('A');
  n := public.via_my_unseen_count();
  PERFORM tst.check(n = 1, 'one unseen after reply, got ' || n);
  PERFORM public.via_mark_seen();
  n := public.via_my_unseen_count();
  PERFORM tst.check(n = 0, 'zero unseen after mark_seen, got ' || n);
  PERFORM public.via_mark_seen();  -- upsert: second call is fine
  SELECT count(*) INTO n FROM public.via_learner_seen;
  PERFORM tst.check(n = 1, 'A reads own seen row');
  PERFORM tst.logout();

  -- A later update after seen_at counts again.
  UPDATE public.via_learner_seen SET seen_at = now() - interval '1 hour' WHERE trainee_id = tst.trainee('A');
  PERFORM tst.login('A');
  PERFORM tst.check(public.via_my_unseen_count() = 1, 'update after seen_at is unseen');
  PERFORM tst.logout();

  PERFORM tst.login('B');
  PERFORM tst.check(public.via_my_unseen_count() = 0, 'B has nothing unseen');
  PERFORM public.via_mark_seen();
  PERFORM tst.logout();
  PERFORM tst.login('admin');
  PERFORM tst.check(public.via_my_unseen_count() = 0, 'non-trainee count is 0');
  PERFORM public.via_mark_seen();  -- no-op for non-trainees
  PERFORM tst.logout();
  SELECT count(*) INTO n FROM public.via_learner_seen;
  PERFORM tst.check(n = 2, 'seen rows only for trainees A and B, got ' || n);
  RAISE NOTICE 'PASS unseen_count';
END $$;
ROLLBACK;

-- Independent reference for "n business days from now" as a Manila date:
-- roll a weekend start to Monday, then step n weekdays. Written with a
-- calendar walk over dates (not via_add_business_days) to cross-check it.
CREATE OR REPLACE FUNCTION tst.manila_bday_date(p_n int) RETURNS date LANGUAGE plpgsql STABLE AS $$
DECLARE d date := (now() AT TIME ZONE 'Asia/Manila')::date; k int := 0;
BEGIN
  WHILE extract(isodow FROM d) > 5 LOOP d := d + 1; END LOOP;
  WHILE k < p_n LOOP
    d := d + 1;
    IF extract(isodow FROM d) <= 5 THEN k := k + 1; END IF;
  END LOOP;
  RETURN d;
END $$;
GRANT EXECUTE ON FUNCTION tst.manila_bday_date(int) TO anon, authenticated;

-- triage_change_recalculates_due -------------------------------------------------------------------
BEGIN;
DO $$
DECLARE r_sp record; r_rr record; r_pr record; r_rt record; s record; v_due timestamptz;
  -- Computed as the superuser: authenticated has no EXECUTE on via_add_business_days.
  v_bd1 timestamptz := public.via_add_business_days(now(), 1);
  v_bd5 timestamptz := public.via_add_business_days(now(), 5);
  v_end_of_day timestamptz :=
    (((now() AT TIME ZONE 'Asia/Manila')::date + 1)::timestamp AT TIME ZONE 'Asia/Manila') - interval '1 second';
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r_sp FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'reviewers', 'no', false);
  SELECT * INTO r_rr FROM public.via_submit('idea', 'training', NULL,
    'Add a recorded version of every live session.', 'consider', 'reviewers', 'no', false);
  SELECT * INTO r_pr FROM public.via_submit('idea', 'processes', NULL,
    'Share the weekly schedule a week in advance.', 'consider', 'reviewers', 'no', false);
  SELECT * INTO r_rt FROM public.via_submit('speak_up', 'tools_systems', NULL,
    'The laptop image keeps losing my settings.', 'look_into', 'reviewers', 'no', false);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  -- routine (+14 days) -> specialist: end of the current Manila day.
  SELECT * INTO s FROM public.via_review(r_sp.id, '{"triage_level":"specialist"}');
  PERFORM tst.check(s.due_at = v_end_of_day, 'specialist due = end of Manila day: ' || s.due_at);
  PERFORM tst.check(to_char(s.due_at AT TIME ZONE 'Asia/Manila', 'HH24:MI:SS') = '23:59:59', 'specialist due 23:59:59 Manila');
  -- routine -> retention_risk: +1 business day.
  SELECT * INTO s FROM public.via_review(r_rr.id, '{"triage_level":"retention_risk"}');
  PERFORM tst.check(s.due_at = v_bd1, 'retention due = +1 business day');
  PERFORM tst.check((s.due_at AT TIME ZONE 'Asia/Manila')::date = tst.manila_bday_date(1),
    'retention due date matches independent calendar walk');
  -- routine -> priority: +5 business days.
  SELECT * INTO s FROM public.via_review(r_pr.id, '{"triage_level":"priority"}');
  PERFORM tst.check(s.due_at = v_bd5, 'priority due = +5 business days');
  PERFORM tst.check((s.due_at AT TIME ZONE 'Asia/Manila')::date = tst.manila_bday_date(5),
    'priority due date matches independent calendar walk');

  -- Deadlines only tighten. retention_risk (+1 bday) -> priority / routine keeps it.
  SELECT due_at INTO v_due FROM public.via_submissions WHERE id = r_rt.id;
  PERFORM tst.check(v_due = v_bd1, 'precondition: submitted as retention_risk');
  SELECT * INTO s FROM public.via_review(r_rt.id, '{"triage_level":"priority"}');
  PERFORM tst.check(s.due_at = v_due, 'retention -> priority keeps earlier deadline');
  SELECT * INTO s FROM public.via_review(r_rt.id, '{"triage_level":"routine"}');
  PERFORM tst.check(s.due_at = v_due, 'priority -> routine leaves deadline unchanged');
  -- specialist -> retention_risk keeps the (earlier) end-of-day deadline.
  SELECT * INTO s FROM public.via_review(r_sp.id, '{"triage_level":"retention_risk"}');
  PERFORM tst.check(s.due_at = v_end_of_day, 'specialist -> retention keeps end-of-day deadline');
  PERFORM tst.logout();

  -- An already-earlier deadline survives escalation; unchanged triage never touches due_at.
  UPDATE public.via_submissions SET due_at = now() + interval '1 hour', triage_level = 'routine' WHERE id = r_pr.id;
  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r_pr.id, '{"triage_level":"retention_risk"}');
  PERFORM tst.check(s.due_at = now() + interval '1 hour', 'escalation keeps an earlier deadline');
  PERFORM tst.logout();
  UPDATE public.via_submissions SET due_at = now() + interval '30 days' WHERE id = r_rr.id;
  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r_rr.id, '{"triage_level":"retention_risk","summary":"x"}');
  PERFORM tst.check(s.due_at = now() + interval '30 days', 'same triage level leaves due_at alone');
  PERFORM tst.logout();
  RAISE NOTICE 'PASS triage_change_recalculates_due';
END $$;
ROLLBACK;

-- escalation_queue_due_date -----------------------------------------------------------------------------
-- routine -> retention_risk: the facilitator check-in is due in 1 business day, not 14 days.
BEGIN;
DO $$
DECLARE r record; s record; q record;
BEGIN
  PERFORM tst.login('A');
  SELECT * INTO r FROM public.via_submit('idea', 'training', NULL,
    'Add a recorded version of every live session.', 'consider', 'reviewers', 'yes', false);
  PERFORM tst.logout();
  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r.id, '{"triage_level":"retention_risk"}');
  PERFORM tst.logout();
  SELECT * INTO q FROM public.action_queue_items WHERE id = s.queue_item_id;
  PERFORM tst.check(q.id IS NOT NULL, 'queue item created');
  PERFORM tst.check(q.due_date = tst.manila_bday_date(1),
    'queue due_date = Manila date of +1 business day (independent): ' || q.due_date);
  PERFORM tst.check(q.due_date = (public.via_add_business_days(now(), 1) AT TIME ZONE 'Asia/Manila')::date,
    'queue due_date = Manila date of via_add_business_days(now(), 1)');
  PERFORM tst.check(q.due_date < current_date + 7, 'queue item not due ~14 days out');
  RAISE NOTICE 'PASS escalation_queue_due_date';
END $$;
ROLLBACK;

-- hr_only_never_earns_xp ------------------------------------------------------------------------------
-- xp_events is readable by all staff; a 'via:<id>' row would let a manager
-- identify an hr_only submitter, so hr_only items never earn XP.
BEGIN;
DO $$
DECLARE r_sh record; r_idea record; s record; n int; v_before int; v_xp int;
BEGIN
  SELECT xp INTO v_before FROM public.trainees WHERE id = tst.trainee('A');
  PERFORM tst.login('A');
  SELECT * INTO r_sh FROM public.via_submit('shoutout', 'trainer', 'Coach Ben',
    'Ben stayed late to help me with my demo.', 'awareness', 'hr_only', 'no', true);
  SELECT * INTO r_idea FROM public.via_submit('idea', 'tools', NULL,
    'We should have a shared template library.', 'consider', 'hr_only', 'no', false);
  PERFORM tst.logout();

  PERFORM tst.login('admin');
  SELECT * INTO s FROM public.via_review(r_sh.id, '{"disposition":"for_awareness"}');
  PERFORM tst.check(s.xp_awarded_at IS NULL, 'hr_only shoutout for_awareness: no XP');
  SELECT * INTO s FROM public.via_review(r_idea.id, '{"disposition":"implemented"}');
  PERFORM tst.check(s.xp_awarded_at IS NULL, 'hr_only idea implemented: no XP');
  PERFORM tst.logout();

  SELECT count(*) INTO n FROM public.xp_events;
  PERFORM tst.check(n = 0, 'hr_only creates no xp_events row, got ' || n);
  SELECT count(*) INTO n FROM public.xp_events WHERE source_key IN ('via:' || r_sh.id, 'via:' || r_idea.id);
  PERFORM tst.check(n = 0, 'no via:<id> source_key for hr_only items');
  SELECT xp INTO v_xp FROM public.trainees WHERE id = tst.trainee('A');
  PERFORM tst.check(v_xp = v_before, 'trainee xp unchanged');
  RAISE NOTICE 'PASS hr_only_never_earns_xp';
END $$;
ROLLBACK;

-- add_business_days_is_internal -----------------------------------------------------------------------
BEGIN;
DO $$
BEGIN
  PERFORM tst.login('A');
  PERFORM tst.expect_state('authenticated via_add_business_days', '42501',
    'SELECT public.via_add_business_days(now(), 1)');
  PERFORM tst.logout();
  PERFORM set_config('test.uid', '', true);
  EXECUTE 'SET LOCAL ROLE anon';
  PERFORM tst.expect_state('anon via_add_business_days', '42501',
    'SELECT public.via_add_business_days(now(), 1)');
  EXECUTE 'SET LOCAL ROLE postgres';
  -- The owner (and so the SECURITY DEFINER functions) can still call it.
  PERFORM tst.check(public.via_add_business_days('2026-11-06 18:00+08', 1) = '2026-11-09 18:00+08',
    'superuser can still call via_add_business_days');
  RAISE NOTICE 'PASS add_business_days_is_internal';
END $$;
ROLLBACK;
