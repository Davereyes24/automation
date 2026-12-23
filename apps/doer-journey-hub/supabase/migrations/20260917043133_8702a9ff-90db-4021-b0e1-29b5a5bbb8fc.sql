CREATE TABLE public.ews_compliance_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id uuid NOT NULL REFERENCES public.trainees(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('infraction','intent_to_resign','intent_withdrawn')),
  review_status text NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','confirmed','dismissed')),
  effective_on date NOT NULL DEFAULT current_date,
  notes text,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ews_compliance_events TO authenticated;
GRANT ALL ON public.ews_compliance_events TO service_role;
ALTER TABLE public.ews_compliance_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage ews compliance events" ON public.ews_compliance_events
  FOR ALL TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());
CREATE INDEX ews_compliance_events_trainee_date_idx
  ON public.ews_compliance_events (trainee_id, effective_on DESC);
CREATE TRIGGER ews_compliance_events_touch
  BEFORE UPDATE ON public.ews_compliance_events
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();