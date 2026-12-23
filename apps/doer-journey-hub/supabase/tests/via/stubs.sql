-- Minimal stand-ins for the live Doer GO schema, used only by scripts/via-db-test.sh.
-- Only the columns VIA touches are modelled; NOT NULL columns and defaults of
-- ews_flags / action_queue_items match the live migrations.
\set ON_ERROR_STOP 1
SET client_min_messages = warning;

-- Supabase roles ------------------------------------------------------------
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Supabase grants table/function/sequence privileges to the API roles by
-- default; mirror that so the migration's REVOKEs are actually exercised.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;

-- auth.uid() ----------------------------------------------------------------
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;

-- Live tables (subset) ------------------------------------------------------
CREATE TYPE public.app_role AS ENUM ('training_facilitator','lda','manager','administrator','learner');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  full_name text NOT NULL,
  role public.app_role NOT NULL DEFAULT 'training_facilitator'
);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_roles FROM anon, authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
CREATE POLICY "users read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE FUNCTION public.is_staff() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid()
    AND r.role::text IN ('training_facilitator','lda','manager','administrator'))
$$;

CREATE TABLE public.cohorts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facilitator_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE TABLE public.trainees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  cohort_id uuid NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  xp integer NOT NULL DEFAULT 0,
  risk_score integer NOT NULL DEFAULT 0
);

CREATE FUNCTION public.my_trainee_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public AS $$
  SELECT t.id FROM public.trainees t WHERE t.user_id = auth.uid() LIMIT 1
$$;

CREATE TABLE public.xp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  action text NOT NULL,
  xp integer NOT NULL,
  source_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Live: unique (trainee_id, source_key) WHERE source_key IS NOT NULL.
CREATE UNIQUE INDEX xp_events_trainee_source_key_idx
  ON public.xp_events (trainee_id, source_key) WHERE source_key IS NOT NULL;

CREATE TABLE public.ews_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  score int NOT NULL,
  level text NOT NULL,
  reasons text[] NOT NULL DEFAULT '{}',
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ews_flags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ews_flags_staff_only" ON public.ews_flags FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE TABLE public.action_queue_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  trainee_id uuid REFERENCES public.trainees(id) ON DELETE CASCADE,
  cohort_id uuid REFERENCES public.cohorts(id) ON DELETE CASCADE,
  item_type text NOT NULL,
  title text NOT NULL,
  detail text,
  priority int NOT NULL DEFAULT 2,
  status text NOT NULL DEFAULT 'open',
  due_date date NOT NULL DEFAULT current_date,
  reassess_date date,
  documentation text,
  created_at timestamptz NOT NULL DEFAULT now(),
  protocol text,
  level text,
  checklist jsonb NOT NULL DEFAULT '[]'::jsonb,
  days_at_level integer NOT NULL DEFAULT 0,
  ews_flag_id uuid REFERENCES public.ews_flags(id) ON DELETE SET NULL
);
ALTER TABLE public.action_queue_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "queue_staff_only" ON public.action_queue_items FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Test helpers --------------------------------------------------------------
CREATE SCHEMA tst;
GRANT USAGE ON SCHEMA tst TO anon, authenticated;

CREATE TABLE tst.people (
  name text PRIMARY KEY,
  user_id uuid NOT NULL,
  trainee_id uuid,
  profile_id uuid
);
GRANT SELECT ON tst.people TO anon, authenticated;

CREATE FUNCTION tst.uid(p_name text) RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT user_id FROM tst.people WHERE name = p_name $$;
CREATE FUNCTION tst.trainee(p_name text) RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT trainee_id FROM tst.people WHERE name = p_name $$;
CREATE FUNCTION tst.profile(p_name text) RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT profile_id FROM tst.people WHERE name = p_name $$;

-- Impersonate a user for the rest of the current transaction.
CREATE FUNCTION tst.login(p_name text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE 'SET LOCAL ROLE postgres';
  PERFORM set_config('test.uid', coalesce(tst.uid(p_name)::text, ''), true);
  EXECUTE 'SET LOCAL ROLE authenticated';
END $$;

-- Back to the superuser (bypasses RLS) to inspect results.
CREATE FUNCTION tst.logout() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE 'SET LOCAL ROLE postgres';
  PERFORM set_config('test.uid', '', true);
END $$;

-- Run p_sql and require it to raise. Errors that indicate a broken test
-- (syntax error, undefined function/table/column, type mismatch) do not count.
CREATE FUNCTION tst.expect_error(p_label text, p_sql text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE raised boolean := false;
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE IN ('42601', '42883', '42P01', '42703', '42804', '42725') THEN
      RAISE EXCEPTION 'test bug in "%": % (%)', p_label, SQLERRM, SQLSTATE;
    END IF;
    raised := true;
  END;
  IF NOT raised THEN
    RAISE EXCEPTION 'expected an error but none was raised: %', p_label;
  END IF;
END $$;

CREATE FUNCTION tst.check(p_ok boolean, p_label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN
    RAISE EXCEPTION 'FAILED: %', p_label;
  END IF;
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tst TO anon, authenticated;

-- Seed -----------------------------------------------------------------------
INSERT INTO tst.people (name, user_id, trainee_id, profile_id) VALUES
  ('A',       '11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-00000000000a', NULL),
  ('B',       '22222222-2222-2222-2222-222222222222', 'b0000000-0000-0000-0000-00000000000b', NULL),
  ('C',       '33333333-3333-3333-3333-333333333333', 'c0000000-0000-0000-0000-00000000000c', NULL),
  ('admin',   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', NULL, 'a0000000-0000-0000-0000-0000000000ad'),
  ('manager', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', NULL, 'b0000000-0000-0000-0000-0000000000ae'),
  ('fac',     'ffffffff-ffff-ffff-ffff-ffffffffffff', NULL, 'f0000000-0000-0000-0000-0000000000fa');

INSERT INTO public.profiles (id, user_id, full_name, role)
SELECT profile_id, user_id,
       CASE name WHEN 'admin' THEN 'Ada Admin' WHEN 'manager' THEN 'Max Manager' ELSE 'Fay Facilitator' END,
       CASE name WHEN 'admin' THEN 'administrator' WHEN 'manager' THEN 'manager' ELSE 'training_facilitator' END::public.app_role
FROM tst.people WHERE profile_id IS NOT NULL;

INSERT INTO public.user_roles (user_id, role) VALUES
  (tst.uid('admin'), 'administrator'),
  (tst.uid('manager'), 'manager'),
  (tst.uid('fac'), 'training_facilitator'),
  (tst.uid('A'), 'learner'),
  (tst.uid('B'), 'learner'),
  (tst.uid('C'), 'learner');

INSERT INTO public.cohorts (id, facilitator_id) VALUES
  ('c0000000-0000-0000-0000-0000000000c1', tst.profile('fac')),
  ('c0000000-0000-0000-0000-0000000000c2', NULL);

INSERT INTO public.trainees (id, user_id, cohort_id, full_name, email, risk_score) VALUES
  (tst.trainee('A'), tst.uid('A'), 'c0000000-0000-0000-0000-0000000000c1', 'Alice Trainee', 'alice@example.test', 37),
  (tst.trainee('B'), tst.uid('B'), 'c0000000-0000-0000-0000-0000000000c1', 'Bob Trainee',   'bob@example.test',   0),
  (tst.trainee('C'), tst.uid('C'), 'c0000000-0000-0000-0000-0000000000c2', 'Cara Trainee',  'cara@example.test',  12);
