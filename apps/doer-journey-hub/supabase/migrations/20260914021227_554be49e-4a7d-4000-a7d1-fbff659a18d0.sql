CREATE TABLE public.daily_reports (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  report_date date NOT NULL DEFAULT current_date,
  kind text NOT NULL CHECK (kind IN ('start','end')),
  done_text text,
  blocked_text text,
  next_text text,
  on_time boolean NOT NULL DEFAULT true,
  xp_awarded integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (trainee_id, report_date, kind)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_reports TO authenticated;
GRANT ALL ON public.daily_reports TO service_role;
ALTER TABLE public.daily_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learners manage own daily reports" ON public.daily_reports
  FOR ALL TO authenticated
  USING (trainee_id = public.my_trainee_id() OR public.is_staff())
  WITH CHECK (trainee_id = public.my_trainee_id() OR public.is_staff());

CREATE TABLE public.progression_levels (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  level integer NOT NULL UNIQUE,
  name text NOT NULL,
  xp_threshold integer NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT SELECT ON public.progression_levels TO authenticated;
GRANT ALL ON public.progression_levels TO service_role;
ALTER TABLE public.progression_levels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in can read levels" ON public.progression_levels
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "staff manage levels" ON public.progression_levels
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE TABLE public.rag_thresholds (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  journey text NOT NULL DEFAULT '*',
  day_number integer,
  red_below integer NOT NULL DEFAULT 30,
  amber_max integer NOT NULL DEFAULT 50,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (journey, day_number)
);
GRANT SELECT ON public.rag_thresholds TO authenticated;
GRANT ALL ON public.rag_thresholds TO service_role;
ALTER TABLE public.rag_thresholds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in can read rag thresholds" ON public.rag_thresholds
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "staff manage rag thresholds" ON public.rag_thresholds
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END; $$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER daily_reports_touch BEFORE UPDATE ON public.daily_reports
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER progression_levels_touch BEFORE UPDATE ON public.progression_levels
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER rag_thresholds_touch BEFORE UPDATE ON public.rag_thresholds
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.progression_levels (level, name, xp_threshold) VALUES
  (1, 'Rookie Doer', 0),
  (2, 'Rising Doer', 100),
  (3, 'Steady Doer', 300),
  (4, 'Pro Doer', 600),
  (5, 'Founder-Ready Doer', 1000);

INSERT INTO public.rag_thresholds (journey, day_number, red_below, amber_max) VALUES
  ('*', NULL, 30, 50);