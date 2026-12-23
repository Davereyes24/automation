ALTER TABLE public.booster_completions
  ADD COLUMN IF NOT EXISTS workbook_id text,
  ADD COLUMN IF NOT EXISTS validation_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS validation_reason text;

ALTER TABLE public.challenge_completions
  ADD COLUMN IF NOT EXISTS workbook_id text,
  ADD COLUMN IF NOT EXISTS validation_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS validation_reason text;

ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS activity_question_id uuid REFERENCES public.activity_questions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS workbook_id text,
  ADD COLUMN IF NOT EXISTS response_text text,
  ADD COLUMN IF NOT EXISTS validation_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS validation_reason text;

ALTER TABLE public.cfu_attempts
  ADD COLUMN IF NOT EXISTS activity_question_id uuid REFERENCES public.activity_questions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS workbook_id text,
  ADD COLUMN IF NOT EXISTS response_text text,
  ADD COLUMN IF NOT EXISTS validation_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS validation_reason text;

CREATE INDEX IF NOT EXISTS quiz_attempts_activity_question_idx ON public.quiz_attempts (activity_question_id);
CREATE INDEX IF NOT EXISTS cfu_attempts_activity_question_idx ON public.cfu_attempts (activity_question_id);