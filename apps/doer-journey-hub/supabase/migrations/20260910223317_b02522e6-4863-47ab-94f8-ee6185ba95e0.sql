-- Trainee profile additions
ALTER TABLE public.trainees
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS ob_cohort_number integer,
  ADD COLUMN IF NOT EXISTS shift_start time NOT NULL DEFAULT '23:00',
  ADD COLUMN IF NOT EXISTS shift_end time NOT NULL DEFAULT '07:00',
  ADD COLUMN IF NOT EXISTS break_minutes integer NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS in_masterlist boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz,
  ADD COLUMN IF NOT EXISTS tutorial_seen boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whats_new_seen text;

CREATE UNIQUE INDEX IF NOT EXISTS trainees_username_key ON public.trainees (lower(username)) WHERE username IS NOT NULL;

-- Boosters become measurable
ALTER TABLE public.doer_boosters
  ADD COLUMN IF NOT EXISTS measure_type text NOT NULL DEFAULT 'confirm',
  ADD COLUMN IF NOT EXISTS measure_label text,
  ADD COLUMN IF NOT EXISTS measure_unit text;

ALTER TABLE public.booster_completions
  ADD COLUMN IF NOT EXISTS measure_value text;

-- Announcements
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  kind text NOT NULL DEFAULT 'event',
  link_url text,
  starts_on date NOT NULL DEFAULT current_date,
  ends_on date,
  pinned boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "announcements readable" ON public.announcements FOR SELECT TO authenticated USING (true);
CREATE POLICY "staff manage announcements" ON public.announcements FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
GRANT INSERT, UPDATE, DELETE ON public.announcements TO authenticated;

-- Community feed
CREATE TABLE IF NOT EXISTS public.community_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  kind text NOT NULL,
  message text NOT NULL,
  xp integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.community_events TO authenticated;
GRANT ALL ON public.community_events TO service_role;
ALTER TABLE public.community_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "feed readable" ON public.community_events FOR SELECT TO authenticated USING (true);
CREATE POLICY "own feed insert" ON public.community_events FOR INSERT TO authenticated
  WITH CHECK (trainee_id = public.my_trainee_id() OR public.is_staff());

CREATE TABLE IF NOT EXISTS public.community_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.community_events(id) ON DELETE CASCADE,
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  emoji text NOT NULL DEFAULT '👏',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, trainee_id, emoji)
);
GRANT SELECT, INSERT, DELETE ON public.community_reactions TO authenticated;
GRANT ALL ON public.community_reactions TO service_role;
ALTER TABLE public.community_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reactions readable" ON public.community_reactions FOR SELECT TO authenticated USING (true);
CREATE POLICY "own reactions write" ON public.community_reactions FOR INSERT TO authenticated
  WITH CHECK (trainee_id = public.my_trainee_id());
CREATE POLICY "own reactions delete" ON public.community_reactions FOR DELETE TO authenticated
  USING (trainee_id = public.my_trainee_id());

-- Mini challenges
CREATE TABLE IF NOT EXISTS public.mini_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_number integer,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL DEFAULT 'Project Plan',
  xp_reward integer NOT NULL DEFAULT 15,
  active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.mini_challenges TO authenticated;
GRANT ALL ON public.mini_challenges TO service_role;
ALTER TABLE public.mini_challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "challenges readable" ON public.mini_challenges FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.challenge_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  challenge_id uuid NOT NULL REFERENCES public.mini_challenges(id) ON DELETE CASCADE,
  proof text,
  xp_awarded integer NOT NULL DEFAULT 0,
  completed_on date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trainee_id, challenge_id)
);
GRANT SELECT, INSERT ON public.challenge_completions TO authenticated;
GRANT ALL ON public.challenge_completions TO service_role;
ALTER TABLE public.challenge_completions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own or staff challenge reads" ON public.challenge_completions FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY "own challenge insert" ON public.challenge_completions FOR INSERT TO authenticated
  WITH CHECK (trainee_id = public.my_trainee_id());

-- Check for understanding
CREATE TABLE IF NOT EXISTS public.cfu_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  day_number integer,
  question text NOT NULL,
  selected_index integer NOT NULL,
  correct_index integer NOT NULL,
  is_correct boolean NOT NULL,
  xp_awarded integer NOT NULL DEFAULT 0,
  attempted_on date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.cfu_attempts TO authenticated;
GRANT ALL ON public.cfu_attempts TO service_role;
ALTER TABLE public.cfu_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own or staff cfu reads" ON public.cfu_attempts FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE POLICY "own cfu insert" ON public.cfu_attempts FOR INSERT TO authenticated
  WITH CHECK (trainee_id = public.my_trainee_id());

-- App feedback
CREATE TABLE IF NOT EXISTS public.app_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid REFERENCES public.trainees(id) ON DELETE SET NULL,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  rating integer,
  category text NOT NULL DEFAULT 'general',
  message text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.app_feedback TO authenticated;
GRANT ALL ON public.app_feedback TO service_role;
ALTER TABLE public.app_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own or staff feedback reads" ON public.app_feedback FOR SELECT TO authenticated
  USING (public.is_staff() OR trainee_id = public.my_trainee_id());
CREATE POLICY "anyone signed in can send feedback" ON public.app_feedback FOR INSERT TO authenticated
  WITH CHECK (true);

-- Safe leaderboard view (username + points only)
CREATE OR REPLACE VIEW public.leaderboard AS
  SELECT t.id, COALESCE(t.username, 'Doer') AS username, t.photo_url, t.xp,
         t.streak_days, t.cohort_id, t.ob_cohort_number, t.journey
  FROM public.trainees t;
GRANT SELECT ON public.leaderboard TO authenticated;