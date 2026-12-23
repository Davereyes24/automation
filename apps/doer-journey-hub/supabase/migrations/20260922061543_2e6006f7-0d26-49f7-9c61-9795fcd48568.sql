CREATE TABLE public.sprout_attendance_days (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  email text NOT NULL,
  day date NOT NULL,
  login_status text,
  logout_status text,
  attended boolean NOT NULL DEFAULT false,
  rest_day boolean NOT NULL DEFAULT false,
  synced_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (trainee_id, day)
);

GRANT SELECT ON public.sprout_attendance_days TO authenticated;
GRANT ALL ON public.sprout_attendance_days TO service_role;

ALTER TABLE public.sprout_attendance_days ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can read all sprout attendance"
ON public.sprout_attendance_days FOR SELECT TO authenticated
USING (public.is_staff());

CREATE POLICY "Learners can read their own sprout attendance"
ON public.sprout_attendance_days FOR SELECT TO authenticated
USING (trainee_id = public.my_trainee_id());

CREATE TRIGGER sprout_attendance_days_touch
BEFORE UPDATE ON public.sprout_attendance_days
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX sprout_attendance_days_day_idx ON public.sprout_attendance_days (day DESC);

ALTER TABLE public.sprout_attendance_days REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'sprout_attendance_days'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.sprout_attendance_days;
  END IF;
END $$;