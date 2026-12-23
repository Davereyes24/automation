CREATE TABLE public.learner_activity_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'screen_view',
  screen text NOT NULL,
  occurred_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX learner_activity_events_trainee_time_idx
  ON public.learner_activity_events (trainee_id, occurred_at DESC);

GRANT SELECT ON public.learner_activity_events TO authenticated;
GRANT ALL ON public.learner_activity_events TO service_role;

ALTER TABLE public.learner_activity_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can read all learner activity"
  ON public.learner_activity_events FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY "Learners can read their own activity"
  ON public.learner_activity_events FOR SELECT TO authenticated
  USING (trainee_id = public.my_trainee_id());