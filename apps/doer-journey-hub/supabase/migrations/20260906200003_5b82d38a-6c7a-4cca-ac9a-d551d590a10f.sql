
-- ROLES
CREATE TYPE public.app_role AS ENUM ('training_facilitator','lda','manager','administrator');

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT,
  role public.app_role NOT NULL DEFAULT 'training_facilitator',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_read" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() OR user_id IS NULL);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)),
    NEW.email,
    COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'training_facilitator')
  );
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.current_role_name()
RETURNS public.app_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
$$;

-- COHORTS
CREATE TABLE public.cohorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  current_day INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active',
  facilitator_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cohorts TO authenticated;
GRANT ALL ON public.cohorts TO service_role;
ALTER TABLE public.cohorts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cohorts_all" ON public.cohorts FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.cohort_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_number INT NOT NULL UNIQUE,
  phase INT NOT NULL,
  phase_name TEXT NOT NULL,
  objective TEXT NOT NULL,
  facilitator_activities TEXT[] NOT NULL DEFAULT '{}',
  community_activities TEXT[] NOT NULL DEFAULT '{}',
  learning_milestone TEXT NOT NULL
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cohort_days TO authenticated;
GRANT ALL ON public.cohort_days TO service_role;
ALTER TABLE public.cohort_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cohort_days_all" ON public.cohort_days FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.trainees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id UUID NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  project_status TEXT NOT NULL DEFAULT 'not_started',
  founder_readiness INT NOT NULL DEFAULT 0,
  risk_level TEXT NOT NULL DEFAULT 'green',
  risk_score INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trainees TO authenticated;
GRANT ALL ON public.trainees TO service_role;
ALTER TABLE public.trainees ENABLE ROW LEVEL SECURITY;
CREATE POLICY "trainees_all" ON public.trainees FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id UUID NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  cohort_id UUID NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  day_number INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'present',
  zoom_minutes INT NOT NULL DEFAULT 0,
  recorded_on DATE NOT NULL DEFAULT current_date,
  UNIQUE (trainee_id, day_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_records TO authenticated;
GRANT ALL ON public.attendance_records TO service_role;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "attendance_all" ON public.attendance_records FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.learning_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id UUID NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  module_name TEXT NOT NULL,
  completion_pct INT NOT NULL DEFAULT 0,
  quiz_score INT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_progress TO authenticated;
GRANT ALL ON public.learning_progress TO service_role;
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learning_all" ON public.learning_progress FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.engagement_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id UUID NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  community_posts INT NOT NULL DEFAULT 0,
  pop_quiz_participation INT NOT NULL DEFAULT 0,
  engagement_score INT NOT NULL DEFAULT 0,
  recorded_on DATE NOT NULL DEFAULT current_date
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.engagement_scores TO authenticated;
GRANT ALL ON public.engagement_scores TO service_role;
ALTER TABLE public.engagement_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "engagement_all" ON public.engagement_scores FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.ews_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  description TEXT,
  weight INT NOT NULL DEFAULT 10,
  yellow_threshold NUMERIC NOT NULL DEFAULT 80,
  red_threshold NUMERIC NOT NULL DEFAULT 60,
  enabled BOOLEAN NOT NULL DEFAULT true
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ews_rules TO authenticated;
GRANT ALL ON public.ews_rules TO service_role;
ALTER TABLE public.ews_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ews_rules_all" ON public.ews_rules FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.ews_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id UUID NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  score INT NOT NULL,
  level TEXT NOT NULL,
  reasons TEXT[] NOT NULL DEFAULT '{}',
  resolved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ews_flags TO authenticated;
GRANT ALL ON public.ews_flags TO service_role;
ALTER TABLE public.ews_flags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ews_flags_all" ON public.ews_flags FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.action_queue_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  trainee_id UUID REFERENCES public.trainees(id) ON DELETE CASCADE,
  cohort_id UUID REFERENCES public.cohorts(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  priority INT NOT NULL DEFAULT 2,
  status TEXT NOT NULL DEFAULT 'open',
  due_date DATE NOT NULL DEFAULT current_date,
  reassess_date DATE,
  documentation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.action_queue_items TO authenticated;
GRANT ALL ON public.action_queue_items TO service_role;
ALTER TABLE public.action_queue_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "queue_all" ON public.action_queue_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.interventions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id UUID NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  facilitator_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ews_flag_id UUID REFERENCES public.ews_flags(id) ON DELETE SET NULL,
  intervention_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  outcome TEXT,
  status TEXT NOT NULL DEFAULT 'ongoing',
  follow_up_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.interventions TO authenticated;
GRANT ALL ON public.interventions TO service_role;
ALTER TABLE public.interventions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "interventions_all" ON public.interventions FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.coaching_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id UUID NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coaching_notes TO authenticated;
GRANT ALL ON public.coaching_notes TO service_role;
ALTER TABLE public.coaching_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notes_all" ON public.coaching_notes FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.project_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id UUID NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  score INT,
  feedback TEXT,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_submissions TO authenticated;
GRANT ALL ON public.project_submissions TO service_role;
ALTER TABLE public.project_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "submissions_all" ON public.project_submissions FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ============ SEED ============
INSERT INTO public.profiles (id, full_name, email, role) VALUES
('aaaaaaaa-0000-4000-8000-000000000001','Maria Santos','maria.santos@door.org','training_facilitator'),
('aaaaaaaa-0000-4000-8000-000000000002','Daniel Okoye','daniel.okoye@door.org','training_facilitator'),
('aaaaaaaa-0000-4000-8000-000000000003','Priya Raman','priya.raman@door.org','training_facilitator'),
('aaaaaaaa-0000-4000-8000-000000000004','Lena Fischer','lena.fischer@door.org','lda'),
('aaaaaaaa-0000-4000-8000-000000000005','Marcus Bell','marcus.bell@door.org','manager'),
('aaaaaaaa-0000-4000-8000-000000000006','Ada Chen','ada.chen@door.org','administrator');

INSERT INTO public.cohorts (id, name, start_date, current_day, facilitator_id) VALUES
('bbbbbbbb-0000-4000-8000-000000000001','DOOR Cohort 12 — Aurora', current_date - 3, 4, 'aaaaaaaa-0000-4000-8000-000000000001'),
('bbbbbbbb-0000-4000-8000-000000000002','DOOR Cohort 11 — Beacon', current_date - 11, 12, 'aaaaaaaa-0000-4000-8000-000000000002'),
('bbbbbbbb-0000-4000-8000-000000000003','DOOR Cohort 10 — Compass', current_date - 17, 18, 'aaaaaaaa-0000-4000-8000-000000000003');

INSERT INTO public.cohort_days (day_number, phase, phase_name, objective, facilitator_activities, community_activities, learning_milestone)
SELECT d,
  CASE WHEN d<=5 THEN 1 WHEN d<=10 THEN 2 WHEN d<=15 THEN 3 ELSE 4 END,
  CASE WHEN d<=5 THEN 'Welcome & Confidence' WHEN d<=10 THEN 'Learn Together' WHEN d<=15 THEN 'Build Resilience' ELSE 'Launch Ready' END,
  CASE
    WHEN d<=5 THEN 'Day ' || d || ': Build belonging and personal confidence'
    WHEN d<=10 THEN 'Day ' || d || ': Learn collaboratively and apply core skills'
    WHEN d<=15 THEN 'Day ' || d || ': Push through obstacles and strengthen habits'
    ELSE 'Day ' || d || ': Finalise the project and prepare to launch'
  END,
  ARRAY['Run live session & take attendance','1:1 check-in with flagged trainees','Post daily prompt in Community'],
  ARRAY['Daily reflection thread','Peer buddy check-in'],
  CASE
    WHEN d<=5 THEN 'Learning Lab module ' || d || ' + welcome pop quiz'
    WHEN d<=10 THEN 'Learning Lab module ' || d || ' + group exercise'
    WHEN d<=15 THEN 'Learning Lab module ' || d || ' + resilience case study'
    ELSE 'Learning Lab module ' || d || ' + project milestone'
  END
FROM generate_series(1,20) d;

INSERT INTO public.ews_rules (rule_key,label,description,weight,yellow_threshold,red_threshold) VALUES
('attendance_rate','Attendance rate','Percent of sessions attended',30,85,70),
('zoom_engagement','Zoom engagement','Average share of session time present',15,80,60),
('pop_quiz','Pop quiz participation','Percent of pop quizzes answered',10,75,50),
('learning_lab','Learning Lab progress','Average module completion',20,80,60),
('project_completion','Project completion','Project milestone progress',15,70,40),
('community','Community participation','Community posts & replies activity',10,60,30);

-- trainees
WITH firsts AS (SELECT ARRAY['Amara','Ben','Chidi','Dara','Elena','Farah','Gabriel','Hana','Ivan','Jade','Kofi','Lucia','Mateo','Nina','Omar'] AS a),
lasts AS (SELECT ARRAY['Ade','Brooks','Cruz','Diallo','Eze','Ferrari','Garcia','Haddad','Ibrahim','Jensen','Kim','Lopez','Mensah','Novak','Ortiz'] AS a),
cs AS (SELECT id, row_number() OVER (ORDER BY current_day) AS cn FROM public.cohorts)
INSERT INTO public.trainees (cohort_id, full_name, email, project_status, founder_readiness, risk_level, risk_score)
SELECT cs.id,
  (SELECT a FROM firsts)[i] || ' ' || (SELECT a FROM lasts)[((i + cs.cn*3) % 15) + 1],
  lower((SELECT a FROM firsts)[i]) || '.' || cs.cn || i || '@trainee.door.org',
  CASE WHEN (i + cs.cn) % 4 = 0 THEN 'not_started' WHEN (i + cs.cn) % 4 = 1 THEN 'in_progress' WHEN (i + cs.cn) % 4 = 2 THEN 'submitted' ELSE 'approved' END,
  40 + ((i * 7 + cs.cn * 11) % 60),
  CASE WHEN (i + cs.cn) % 7 = 0 THEN 'red' WHEN (i + cs.cn) % 3 = 0 THEN 'yellow' ELSE 'green' END,
  CASE WHEN (i + cs.cn) % 7 = 0 THEN 30 + (i % 15) WHEN (i + cs.cn) % 3 = 0 THEN 55 + (i % 20) ELSE 80 + (i % 18) END
FROM cs, generate_series(1,15) i;

-- attendance for each elapsed day
INSERT INTO public.attendance_records (trainee_id, cohort_id, day_number, status, zoom_minutes, recorded_on)
SELECT t.id, t.cohort_id, d,
  CASE WHEN t.risk_level='red' AND d % 3 = 0 THEN 'absent'
       WHEN t.risk_level='yellow' AND d % 5 = 0 THEN 'late'
       ELSE 'present' END,
  CASE WHEN t.risk_level='red' AND d % 3 = 0 THEN 0
       WHEN t.risk_level='yellow' THEN 55 + (d % 20)
       ELSE 80 + (d % 15) END,
  c.start_date + (d - 1)
FROM public.trainees t
JOIN public.cohorts c ON c.id = t.cohort_id
CROSS JOIN LATERAL generate_series(1, c.current_day) d;

INSERT INTO public.learning_progress (trainee_id, module_name, completion_pct, quiz_score)
SELECT t.id, m.name,
  LEAST(100, GREATEST(0, t.risk_score - 10 + (m.idx * 5))),
  LEAST(100, GREATEST(20, t.risk_score - 5 + m.idx * 3))
FROM public.trainees t
CROSS JOIN (VALUES ('Founder Mindset',1),('Customer Discovery',2),('Build & Ship',3)) AS m(name, idx);

INSERT INTO public.engagement_scores (trainee_id, community_posts, pop_quiz_participation, engagement_score)
SELECT t.id, GREATEST(0, (t.risk_score / 10)), LEAST(100, t.risk_score + 5), t.risk_score
FROM public.trainees t;

INSERT INTO public.project_submissions (trainee_id, title, status, score, feedback, submitted_at)
SELECT t.id, 'Venture Concept — ' || t.full_name,
  CASE t.project_status WHEN 'approved' THEN 'approved' WHEN 'submitted' THEN 'pending_review' WHEN 'in_progress' THEN 'draft' ELSE 'missing' END,
  CASE WHEN t.project_status IN ('approved','submitted') THEN 60 + (t.risk_score % 40) ELSE NULL END,
  CASE WHEN t.project_status = 'approved' THEN 'Strong problem framing, clear next steps.' ELSE NULL END,
  CASE WHEN t.project_status IN ('approved','submitted') THEN now() - interval '2 days' ELSE NULL END
FROM public.trainees t;

INSERT INTO public.ews_flags (trainee_id, score, level, reasons)
SELECT t.id, t.risk_score, t.risk_level,
  CASE WHEN t.risk_level='red'
    THEN ARRAY['Attendance below 70%','No Learning Lab activity in 3 days','Project not started','Silent in Community']
    ELSE ARRAY['Attendance slipping (2 late arrivals)','Learning Lab completion under 80%'] END
FROM public.trainees t WHERE t.risk_level IN ('red','yellow');

INSERT INTO public.action_queue_items (assignee_id, trainee_id, cohort_id, item_type, title, detail, priority, due_date)
SELECT c.facilitator_id, t.id, t.cohort_id,
  CASE WHEN t.risk_level='red' THEN 'at_risk_contact' ELSE 'attendance_concern' END,
  CASE WHEN t.risk_level='red' THEN 'Call ' || t.full_name || ' — red risk' ELSE 'Check in with ' || t.full_name || ' — attendance slipping' END,
  'Identify → Reach Out → Support → Document → Reassess',
  CASE WHEN t.risk_level='red' THEN 1 ELSE 2 END,
  current_date
FROM public.trainees t JOIN public.cohorts c ON c.id = t.cohort_id
WHERE t.risk_level IN ('red','yellow');

INSERT INTO public.action_queue_items (assignee_id, trainee_id, cohort_id, item_type, title, detail, priority, due_date)
SELECT c.facilitator_id, t.id, t.cohort_id, 'missing_submission',
  'Missing project submission — ' || t.full_name,
  'Trainee has not started their venture concept. Confirm blockers and agree a submission date.', 2, current_date
FROM public.trainees t JOIN public.cohorts c ON c.id = t.cohort_id
WHERE t.project_status = 'not_started';

INSERT INTO public.interventions (trainee_id, facilitator_id, intervention_type, summary, outcome, status, follow_up_date)
SELECT t.id, c.facilitator_id,
  CASE WHEN t.risk_level='red' THEN 'recovery_plan' ELSE 'coaching_session' END,
  CASE WHEN t.risk_level='red' THEN 'Recovery plan agreed: catch-up sessions and daily check-ins for one week.'
       ELSE 'Coaching call on time management and Learning Lab pacing.' END,
  CASE WHEN t.risk_level='red' THEN NULL ELSE 'Trainee re-engaged with Learning Lab.' END,
  CASE WHEN t.risk_level='red' THEN 'ongoing' ELSE 'resolved' END,
  current_date + 3
FROM public.trainees t JOIN public.cohorts c ON c.id = t.cohort_id
WHERE t.risk_level IN ('red','yellow');

INSERT INTO public.coaching_notes (trainee_id, author_id, author_name, note)
SELECT t.id, c.facilitator_id, p.full_name,
  'Initial onboarding call completed. Motivated, but juggling a part-time job — watch evening session attendance.'
FROM public.trainees t
JOIN public.cohorts c ON c.id = t.cohort_id
LEFT JOIN public.profiles p ON p.id = c.facilitator_id
WHERE t.risk_level <> 'green';
