
-- Reflection prompts per energy level
CREATE TABLE public.motivation_messages (
  id uuid primary key default gen_random_uuid(),
  energy_level text not null,
  question text not null,
  coach_message text not null,
  category text not null default 'wellbeing',
  active boolean not null default true,
  display_order integer not null default 0
);
GRANT SELECT ON public.motivation_messages TO authenticated;
GRANT ALL ON public.motivation_messages TO service_role;
ALTER TABLE public.motivation_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read prompts" ON public.motivation_messages FOR SELECT TO authenticated USING (true);

-- Lesson reflection & application (Journey)
CREATE TABLE public.lesson_reflections (
  id uuid primary key default gen_random_uuid(),
  trainee_id uuid not null,
  lesson_name text not null,
  day_number integer,
  confidence text not null,
  application text not null,
  support_need text,
  created_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_reflections TO authenticated;
GRANT ALL ON public.lesson_reflections TO service_role;
ALTER TABLE public.lesson_reflections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users manage lesson reflections" ON public.lesson_reflections FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Learner preferences
CREATE TABLE public.learner_preferences (
  trainee_id uuid primary key,
  learning_reminders boolean not null default true,
  booster_reminders boolean not null default true,
  reflection_reminders boolean not null default true,
  announcements boolean not null default true,
  font_size text not null default 'normal',
  updated_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learner_preferences TO authenticated;
GRANT ALL ON public.learner_preferences TO service_role;
ALTER TABLE public.learner_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users manage preferences" ON public.learner_preferences FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Support requests / feedback
CREATE TABLE public.support_requests (
  id uuid primary key default gen_random_uuid(),
  trainee_id uuid not null,
  kind text not null,
  message text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_requests TO authenticated;
GRANT ALL ON public.support_requests TO service_role;
ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users manage support requests" ON public.support_requests FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Pause reflections get prompt context
ALTER TABLE public.pause_reflections
  ADD COLUMN IF NOT EXISTS energy_level text,
  ADD COLUMN IF NOT EXISTS prompt text;

-- Achievements gain milestone kind
ALTER TABLE public.achievements
  ADD COLUMN IF NOT EXISTS kind text not null default 'achievement';

INSERT INTO public.motivation_messages (energy_level, question, coach_message, category, display_order) VALUES
('energized','What''s one thing you''re excited to accomplish today?','Love that energy. Put it into the one task that moves you furthest today.','wellbeing',1),
('energized','Who could benefit from your energy today?','Sharing momentum multiplies it. A quick message to a peer goes a long way.','culture',2),
('ready','What''s the most important task you''ll complete today?','Great. Name it, start it, and let everything else wait its turn.','productivity',1),
('ready','What would make today feel like a win?','Clear intent beats a long list. One meaningful win is plenty.','productivity',2),
('okay','What''s one small win you can create today?','Okay days still count. Small, steady steps build real progress.','wellbeing',1),
('okay','What''s one thing you can make easier for yourself today?','You don''t need a perfect day — just a workable one.','wellbeing',2),
('tired','What''s making today feel difficult?','Tired days are part of the journey. Do the next small thing and rest well after.','wellbeing',1),
('tired','What''s one thing you can let go of today?','Protecting your energy is a skill. Choose less, finish it well.','wellbeing',2),
('overwhelmed','What''s the one thing you can simplify right now?','You don''t have to solve everything today. Focus on the next step, and let progress build from there.','wellbeing',1),
('overwhelmed','Who could you ask for help today?','Asking for help early is a strength. Your trainer is here for exactly this.','communication',2);

INSERT INTO public.achievements (key, name, description, icon, xp_threshold, streak_threshold, sort_order, kind) VALUES
('first_week','First Week Completed','You made it through your first week of the journey.','flag',null,7,20,'milestone'),
('xp_1000','1,000 XP Earned','A thousand points of steady effort.','star',1000,null,21,'milestone'),
('streak_30','30-Day Streak','A full month of showing up.','flame',null,30,22,'milestone'),
('graduation_ready','Graduation Ready','You''re in the final stretch of your journey.','trophy',1500,null,23,'milestone');
