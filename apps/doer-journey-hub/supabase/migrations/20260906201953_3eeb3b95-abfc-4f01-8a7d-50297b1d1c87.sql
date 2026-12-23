-- 1. Rules catalogue becomes point-based
ALTER TABLE public.ews_rules
  DROP COLUMN IF EXISTS weight,
  DROP COLUMN IF EXISTS yellow_threshold,
  DROP COLUMN IF EXISTS red_threshold;

ALTER TABLE public.ews_rules
  ADD COLUMN IF NOT EXISTS signal text NOT NULL DEFAULT 'attendance',
  ADD COLUMN IF NOT EXISTS signal_label text NOT NULL DEFAULT 'Attendance',
  ADD COLUMN IF NOT EXISTS points integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS signal_cap integer NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

DELETE FROM public.ews_rules;
ALTER TABLE public.ews_rules ADD CONSTRAINT ews_rules_rule_key_unique UNIQUE (rule_key);

INSERT INTO public.ews_rules (rule_key, signal, signal_label, label, description, points, signal_cap, sort_order, enabled) VALUES
('att_missed_1','attendance','Attendance','1 missed session (unexcused)','A single unexcused absence',10,25,10,true),
('att_missed_2_consec','attendance','Attendance','2 consecutive missed sessions','Two absences back to back',20,25,20,true),
('att_missed_3plus','attendance','Attendance','3+ missed sessions total','Three or more absences overall',25,25,30,true),
('att_late_3plus','attendance','Attendance','Late arrival 3+ times','Chronic lateness',5,25,40,true),
('zoom_camera_off_2','zoom','Zoom Engagement','Camera off entire session 2+ days','Camera off for two or more full sessions',5,15,50,true),
('zoom_no_participation_2','zoom','Zoom Engagement','No verbal/chat participation 2+ consecutive sessions','Silent for two consecutive sessions',10,15,60,true),
('zoom_below_avg_3','zoom','Zoom Engagement','Engagement below cohort average 3+ days','Sustained below-average engagement',15,15,70,true),
('quiz_missed_1','quiz','Pop Quiz Participation','1 missed quiz','Missed a single pop quiz',5,10,80,true),
('quiz_missed_2plus','quiz','Pop Quiz Participation','2+ missed quizzes','Missed two or more pop quizzes',10,10,90,true),
('quiz_low_score_2','quiz','Pop Quiz Participation','Score below 50% on 2+ quizzes','Repeated low quiz scores',8,10,100,true),
('lab_behind_1','learning','Learning Lab Progress','1 day behind expected module pace','Slightly behind pace',8,20,110,true),
('lab_behind_2plus','learning','Learning Lab Progress','2+ days behind expected pace','Materially behind pace',15,20,120,true),
('lab_inactive_2','learning','Learning Lab Progress','No Learning Lab activity for 2+ days','Inactive in the Learning Lab',20,20,130,true),
('proj_late','project','Project Completion','Late submission','Submitted after the deadline',8,15,140,true),
('proj_missing','project','Project Completion','Missing submission past deadline','No submission after the deadline',15,15,150,true),
('proj_rework','project','Project Completion','Submission rejected / needs major rework','Rejected submission',10,15,160,true),
('comm_no_posts_3','community','Community Participation','No posts or comments in 3+ days','Quiet in the community',5,10,170,true),
('comm_none_phase','community','Community Participation','No participation for the entire phase','Absent from the community all phase',10,10,180,true),
('behavior_low','behavior','Behavioral Concerns','Facilitator-logged concern (low)','Low-severity concern with a note',5,25,190,true),
('behavior_medium','behavior','Behavioral Concerns','Facilitator-logged concern (medium)','Medium-severity concern with a note',15,25,200,true),
('behavior_high','behavior','Behavioral Concerns','Facilitator-logged concern (high)','High-severity concern with a note',25,25,210,true);

-- 2. Configurable thresholds / escalation timing
CREATE TABLE public.ews_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  yellow_min integer NOT NULL DEFAULT 25,
  red_min integer NOT NULL DEFAULT 55,
  escalation_days integer NOT NULL DEFAULT 3,
  red_no_improvement_days integer NOT NULL DEFAULT 5,
  max_score integer NOT NULL DEFAULT 100,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.ews_settings TO authenticated;
GRANT ALL ON public.ews_settings TO service_role;
ALTER TABLE public.ews_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY ews_settings_all ON public.ews_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);
INSERT INTO public.ews_settings (id) VALUES (true);

-- 3. Daily score snapshots
CREATE TABLE public.ews_score_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  cohort_id uuid REFERENCES public.cohorts(id) ON DELETE CASCADE,
  score integer NOT NULL,
  level text NOT NULL DEFAULT 'green',
  reasons text[] NOT NULL DEFAULT '{}',
  recorded_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trainee_id, recorded_on)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ews_score_history TO authenticated;
GRANT ALL ON public.ews_score_history TO service_role;
ALTER TABLE public.ews_score_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY ews_score_history_all ON public.ews_score_history FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 4. Behavioural concerns (manual signal)
CREATE TABLE public.behavioral_concerns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  severity text NOT NULL DEFAULT 'low' CHECK (severity IN ('low','medium','high')),
  note text NOT NULL,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.behavioral_concerns TO authenticated;
GRANT ALL ON public.behavioral_concerns TO service_role;
ALTER TABLE public.behavioral_concerns ENABLE ROW LEVEL SECURITY;
CREATE POLICY behavioral_concerns_all ON public.behavioral_concerns FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 5. Manager escalations
CREATE TABLE public.escalations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  cohort_id uuid REFERENCES public.cohorts(id) ON DELETE CASCADE,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  decision text,
  decision_note text,
  manager_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  decided_at timestamptz,
  opened_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.escalations TO authenticated;
GRANT ALL ON public.escalations TO service_role;
ALTER TABLE public.escalations ENABLE ROW LEVEL SECURITY;
CREATE POLICY escalations_all ON public.escalations FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 6. In-app notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_role text,
  trainee_id uuid REFERENCES public.trainees(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY notifications_all ON public.notifications FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 7. Protocol checklists on queue items
ALTER TABLE public.action_queue_items
  ADD COLUMN IF NOT EXISTS protocol text,
  ADD COLUMN IF NOT EXISTS level text,
  ADD COLUMN IF NOT EXISTS checklist jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS days_at_level integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ews_flag_id uuid REFERENCES public.ews_flags(id) ON DELETE SET NULL;

-- 8. Richer source signals
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS camera_on boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS participated boolean NOT NULL DEFAULT true;

ALTER TABLE public.engagement_scores
  ADD COLUMN IF NOT EXISTS quiz_taken boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS quiz_score integer;

ALTER TABLE public.learning_progress
  ADD COLUMN IF NOT EXISTS expected_pct integer NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS last_activity_on date NOT NULL DEFAULT CURRENT_DATE;

ALTER TABLE public.project_submissions
  ADD COLUMN IF NOT EXISTS due_date date;

CREATE INDEX IF NOT EXISTS idx_score_history_trainee ON public.ews_score_history (trainee_id, recorded_on DESC);
CREATE INDEX IF NOT EXISTS idx_concerns_trainee ON public.behavioral_concerns (trainee_id);