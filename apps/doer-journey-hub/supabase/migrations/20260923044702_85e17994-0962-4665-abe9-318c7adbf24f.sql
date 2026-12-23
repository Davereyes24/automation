ALTER TABLE public.trainees
  ADD COLUMN IF NOT EXISTS cohort_label text,
  ADD COLUMN IF NOT EXISTS training_start_date date,
  ADD COLUMN IF NOT EXISTS cohort_source text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS cohort_synced_at timestamptz,
  ADD COLUMN IF NOT EXISTS assignment_locked boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.trainees.assignment_locked IS 'When true, the automatic cohort/path sync leaves this learner alone (trainer override).';