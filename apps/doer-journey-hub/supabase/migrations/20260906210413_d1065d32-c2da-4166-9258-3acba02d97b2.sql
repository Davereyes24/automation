
-- Helper functions
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.role::text IN ('training_facilitator','lda','manager','administrator')
  )
$$;
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

-- learner profile fields on trainees
ALTER TABLE public.trainees
  ADD COLUMN IF NOT EXISTS user_id uuid,
  ADD COLUMN IF NOT EXISTS preferred_name text,
  ADD COLUMN IF NOT EXISTS photo_url text,
  ADD COLUMN IF NOT EXISTS journey text NOT NULL DEFAULT 'onboarding',
  ADD COLUMN IF NOT EXISTS journey_step text,
  ADD COLUMN IF NOT EXISTS xp integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS streak_days integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS first_login_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS trainees_user_id_key ON public.trainees(user_id) WHERE user_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.my_trainee_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id FROM public.trainees t WHERE t.user_id = auth.uid() LIMIT 1
$$;
REVOKE EXECUTE ON FUNCTION public.my_trainee_id() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.my_trainee_id() TO authenticated;

-- Daily check-ins
CREATE TABLE IF NOT EXISTS public.daily_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  checkin_date date NOT NULL DEFAULT current_date,
  energy_level text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trainee_id, checkin_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_checkins TO authenticated;
GRANT ALL ON public.daily_checkins TO service_role;
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
CREATE POLICY daily_checkins_read ON public.daily_checkins FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY daily_checkins_write ON public.daily_checkins FOR INSERT TO authenticated
  WITH CHECK (trainee_id = public.my_trainee_id());
CREATE POLICY daily_checkins_update ON public.daily_checkins FOR UPDATE TO authenticated
  USING (trainee_id = public.my_trainee_id()) WITH CHECK (trainee_id = public.my_trainee_id());

-- Pause reflections
CREATE TABLE IF NOT EXISTS public.pause_reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  reflection_date date NOT NULL DEFAULT current_date,
  focus_text text,
  commitment_text text,
  skipped boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trainee_id, reflection_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pause_reflections TO authenticated;
GRANT ALL ON public.pause_reflections TO service_role;
ALTER TABLE public.pause_reflections ENABLE ROW LEVEL SECURITY;
CREATE POLICY pause_read ON public.pause_reflections FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY pause_insert ON public.pause_reflections FOR INSERT TO authenticated
  WITH CHECK (trainee_id = public.my_trainee_id());
CREATE POLICY pause_update ON public.pause_reflections FOR UPDATE TO authenticated
  USING (trainee_id = public.my_trainee_id()) WITH CHECK (trainee_id = public.my_trainee_id());

-- Doer boosters (reference data)
CREATE TABLE IF NOT EXISTS public.doer_boosters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  why_it_matters text,
  category text NOT NULL,
  xp_reward integer NOT NULL DEFAULT 10,
  active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.doer_boosters TO authenticated;
GRANT ALL ON public.doer_boosters TO service_role;
ALTER TABLE public.doer_boosters ENABLE ROW LEVEL SECURITY;
CREATE POLICY boosters_read ON public.doer_boosters FOR SELECT TO authenticated USING (true);
CREATE POLICY boosters_manage ON public.doer_boosters FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE TABLE IF NOT EXISTS public.booster_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  booster_id uuid NOT NULL REFERENCES public.doer_boosters(id) ON DELETE CASCADE,
  completed_on date NOT NULL DEFAULT current_date,
  xp_awarded integer NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trainee_id, completed_on)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booster_completions TO authenticated;
GRANT ALL ON public.booster_completions TO service_role;
ALTER TABLE public.booster_completions ENABLE ROW LEVEL SECURITY;
CREATE POLICY bc_read ON public.booster_completions FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY bc_insert ON public.booster_completions FOR INSERT TO authenticated
  WITH CHECK (trainee_id = public.my_trainee_id());

-- XP ledger
CREATE TABLE IF NOT EXISTS public.xp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  action text NOT NULL,
  xp integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.xp_events TO authenticated;
GRANT ALL ON public.xp_events TO service_role;
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY xp_read ON public.xp_events FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY xp_insert ON public.xp_events FOR INSERT TO authenticated
  WITH CHECK (trainee_id = public.my_trainee_id());

-- Coach responses per energy level
CREATE TABLE IF NOT EXISTS public.coach_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  energy_level text NOT NULL,
  headline text NOT NULL,
  message text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coach_messages TO authenticated;
GRANT ALL ON public.coach_messages TO service_role;
ALTER TABLE public.coach_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY coach_read ON public.coach_messages FOR SELECT TO authenticated USING (true);
CREATE POLICY coach_manage ON public.coach_messages FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Achievements
CREATE TABLE IF NOT EXISTS public.achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  icon text NOT NULL DEFAULT 'trophy',
  xp_threshold integer,
  streak_threshold integer,
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.achievements TO authenticated;
GRANT ALL ON public.achievements TO service_role;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY ach_read ON public.achievements FOR SELECT TO authenticated USING (true);
CREATE POLICY ach_manage ON public.achievements FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Seed content
INSERT INTO public.coach_messages (energy_level, headline, message, sort_order) VALUES
 ('energized','You''re feeling Energized','Brilliant. Channel that energy into your most important task first.',1),
 ('ready','You''re feeling Ready','You''re showing up today. Let''s keep the momentum going.',2),
 ('okay','You''re feeling Okay','Steady days build strong habits. One small step is enough.',3),
 ('tired','You''re feeling Tired','Thanks for being honest. Start with something light and build from there.',4),
 ('overwhelmed','You''re feeling Overwhelmed','You don''t have to carry this alone. Pick one thing, and reach out for support.',5);

INSERT INTO public.doer_boosters (title, description, why_it_matters, category, xp_reward, display_order) VALUES
 ('Meeting Ready','Join every meeting with your background set, microphone working, camera ready and five minutes early.','First impressions in a remote team are made in the first thirty seconds of a call.','Professionalism',10,1),
 ('Inbox Within the Hour','Reply to client and team messages within one hour today.','Fast, predictable replies are the number one thing founders notice.','Communication',10,2),
 ('Three Priorities','Write down your top three priorities before you start work.','Clarity in the morning prevents a scattered afternoon.','Productivity',10,3),
 ('Review Yesterday''s Feedback','Re-read the feedback you received yesterday and note one change you''ll make.','Acting on feedback is what separates a good Doer from a great one.','Ownership',10,4),
 ('Mindful Pause','Step away from the screen for five minutes and stretch.','Your focus recovers faster when you give it a break on purpose.','Wellbeing',10,5),
 ('Thank a Teammate','Send one specific thank-you message to someone in your cohort.','Recognition builds the culture you want to work in.','Culture',10,6),
 ('Test Your Setup','Check your microphone, camera and connection before your first call.','Technical hiccups cost trust you can''t win back easily.','Professionalism',10,7),
 ('Confirm Client Messages','Acknowledge every client message, even if the full answer comes later.','Silence feels like neglect; acknowledgement feels like reliability.','Communication',10,8),
 ('Close the Tabs','Close every browser tab you don''t need for the next hour.','Fewer tabs, fewer switches, more finished work.','Productivity',10,9),
 ('Update Your Tracker','Bring your task tracker up to date before you log off.','A current tracker means nobody has to chase you for status.','Ownership',10,10),
 ('Drink Water','Keep water at your desk and finish a glass this morning.','Small physical habits hold up your focus over a long day.','Wellbeing',10,11),
 ('Celebrate a Classmate','Post one win from a classmate in the community channel.','Celebrating others is the fastest way to build a team that celebrates you.','Culture',10,12);

INSERT INTO public.achievements (key, name, description, icon, xp_threshold, streak_threshold, sort_order) VALUES
 ('first_step','First Step','Completed your first daily check-in.','sparkles',5,NULL,1),
 ('first_booster','Doer Booster','Completed your first Doer Booster.','zap',NULL,NULL,2),
 ('consistency_champion','Consistency Champion','Checked in seven days in a row.','flame',NULL,7,3),
 ('momentum','Momentum','Earned 500 XP.','trending-up',500,NULL,4),
 ('unstoppable','Unstoppable','Earned 1,500 XP.','trophy',1500,NULL,5);
