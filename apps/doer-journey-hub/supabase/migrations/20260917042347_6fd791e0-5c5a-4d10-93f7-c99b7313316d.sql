ALTER TABLE public.doer_boosters
  ADD COLUMN IF NOT EXISTS workbook_id text,
  ADD COLUMN IF NOT EXISTS day_number integer,
  ADD COLUMN IF NOT EXISTS focus text,
  ADD COLUMN IF NOT EXISTS action_text text,
  ADD COLUMN IF NOT EXISTS completion_prompt text,
  ADD COLUMN IF NOT EXISTS minutes integer,
  ADD COLUMN IF NOT EXISTS acceptance_criteria text,
  ADD COLUMN IF NOT EXISTS followup_prompt text;

CREATE UNIQUE INDEX IF NOT EXISTS doer_boosters_workbook_id_key
  ON public.doer_boosters (workbook_id) WHERE workbook_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS doer_boosters_day_number_idx
  ON public.doer_boosters (day_number, display_order) WHERE active;

ALTER TABLE public.mini_challenges
  ADD COLUMN IF NOT EXISTS workbook_id text,
  ADD COLUMN IF NOT EXISTS timing text,
  ADD COLUMN IF NOT EXISTS audience text,
  ADD COLUMN IF NOT EXISTS destination text,
  ADD COLUMN IF NOT EXISTS completion_prompt text,
  ADD COLUMN IF NOT EXISTS minutes integer,
  ADD COLUMN IF NOT EXISTS acceptance_criteria text,
  ADD COLUMN IF NOT EXISTS incorrect_indicators text,
  ADD COLUMN IF NOT EXISTS followup_prompt text;

CREATE UNIQUE INDEX IF NOT EXISTS mini_challenges_workbook_id_key
  ON public.mini_challenges (workbook_id) WHERE workbook_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS mini_challenges_day_number_idx
  ON public.mini_challenges (day_number, display_order) WHERE active;

CREATE TABLE public.activity_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workbook_id text NOT NULL UNIQUE,
  week integer,
  day_number integer NOT NULL,
  topic text NOT NULL,
  question_type text NOT NULL,
  question text NOT NULL,
  expected_answer_points text NOT NULL,
  acceptance_criteria text NOT NULL,
  example_needing_followup text,
  followup_prompt text,
  minutes integer,
  source_basis text,
  content_status text,
  context_limits text,
  active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.activity_questions TO authenticated;
GRANT ALL ON public.activity_questions TO service_role;
GRANT INSERT, UPDATE, DELETE ON public.activity_questions TO authenticated;
ALTER TABLE public.activity_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "activity questions readable" ON public.activity_questions
  FOR SELECT TO authenticated USING (active OR public.is_staff());
CREATE POLICY "staff manage activity questions" ON public.activity_questions
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE TRIGGER activity_questions_touch
  BEFORE UPDATE ON public.activity_questions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();