ALTER TABLE public.trainees ADD COLUMN IF NOT EXISTS learning_path text NOT NULL DEFAULT 'OB';
ALTER TABLE public.trainees ADD COLUMN IF NOT EXISTS onboarding_track text NOT NULL DEFAULT 'VMA';

CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  module_title text NOT NULL,
  day_number integer,
  question text NOT NULL,
  selected_index integer NOT NULL,
  correct_index integer NOT NULL,
  is_correct boolean NOT NULL,
  xp_awarded integer NOT NULL DEFAULT 0,
  attempted_on date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_attempts TO authenticated;
GRANT ALL ON public.quiz_attempts TO service_role;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Learners manage own quiz attempts" ON public.quiz_attempts
FOR ALL TO authenticated
USING (trainee_id = public.my_trainee_id() OR public.is_staff())
WITH CHECK (trainee_id = public.my_trainee_id() OR public.is_staff());

CREATE INDEX IF NOT EXISTS quiz_attempts_trainee_idx ON public.quiz_attempts (trainee_id, attempted_on DESC);

INSERT INTO public.doer_boosters (title, description, why_it_matters, category, xp_reward, active, display_order)
SELECT v.title, v.description, v.why, 'Daily Habit', v.xp, true, v.ord
FROM (VALUES
  ('Check Inbox & Organize', 'Clear and organise your inbox before you start the day.', 'A clear inbox means nothing important slips past you.', 10, 101),
  ('Verify Tech & Internet Speed', 'Run a quick check on your device, headset and connection.', 'Tech checks prevent avoidable disruptions during live sessions.', 10, 102),
  ('Review Yesterday''s Notes', 'Skim what you learned yesterday before today''s session.', 'Revisiting notes locks learning into long-term memory.', 15, 103)
) AS v(title, description, why, xp, ord)
WHERE NOT EXISTS (SELECT 1 FROM public.doer_boosters b WHERE b.title = v.title);