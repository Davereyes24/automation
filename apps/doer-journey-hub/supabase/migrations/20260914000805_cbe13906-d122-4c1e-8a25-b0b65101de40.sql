CREATE TABLE IF NOT EXISTS public.submission_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  report_date date NOT NULL DEFAULT current_date,
  source text NOT NULL,
  source_id text,
  prompt text,
  response_text text NOT NULL,
  flag text NOT NULL DEFAULT 'green',
  concern text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS submission_reviews_date_idx ON public.submission_reviews (report_date DESC);
CREATE INDEX IF NOT EXISTS submission_reviews_trainee_idx ON public.submission_reviews (trainee_id);
GRANT SELECT ON public.submission_reviews TO authenticated;
GRANT ALL ON public.submission_reviews TO service_role;
ALTER TABLE public.submission_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read submission reviews" ON public.submission_reviews FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE TABLE IF NOT EXISTS public.daily_ai_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date date NOT NULL UNIQUE,
  model text,
  summary text NOT NULL DEFAULT '',
  submissions_reviewed integer NOT NULL DEFAULT 0,
  red_count integer NOT NULL DEFAULT 0,
  amber_count integer NOT NULL DEFAULT 0,
  green_count integer NOT NULL DEFAULT 0,
  generated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.daily_ai_reports TO authenticated;
GRANT ALL ON public.daily_ai_reports TO service_role;
ALTER TABLE public.daily_ai_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read daily ai reports" ON public.daily_ai_reports FOR SELECT TO authenticated
  USING (public.is_staff());