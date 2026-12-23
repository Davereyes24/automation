CREATE TABLE public.workbook_activity_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  activity_type text NOT NULL CHECK (activity_type IN ('booster','challenge','question')),
  workbook_id text NOT NULL,
  day_number integer,
  response_text text NOT NULL,
  validation_status text NOT NULL CHECK (validation_status IN ('accepted','followup','rejected')),
  validation_reason text,
  xp_awarded integer NOT NULL DEFAULT 0,
  completed_on date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trainee_id, workbook_id, completed_on)
);
GRANT SELECT ON public.workbook_activity_submissions TO authenticated;
GRANT ALL ON public.workbook_activity_submissions TO service_role;
ALTER TABLE public.workbook_activity_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own or staff workbook submission reads" ON public.workbook_activity_submissions
  FOR SELECT TO authenticated USING (trainee_id = public.my_trainee_id() OR public.is_staff());
CREATE INDEX workbook_activity_submissions_trainee_day_idx
  ON public.workbook_activity_submissions (trainee_id, completed_on DESC);