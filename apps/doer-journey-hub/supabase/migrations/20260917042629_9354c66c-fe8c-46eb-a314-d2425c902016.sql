ALTER TABLE public.workbook_activity_submissions
  DROP CONSTRAINT workbook_activity_submissions_trainee_id_workbook_id_comple_key;
CREATE UNIQUE INDEX workbook_activity_one_accepted_per_day
  ON public.workbook_activity_submissions (trainee_id, workbook_id, completed_on)
  WHERE validation_status = 'accepted';