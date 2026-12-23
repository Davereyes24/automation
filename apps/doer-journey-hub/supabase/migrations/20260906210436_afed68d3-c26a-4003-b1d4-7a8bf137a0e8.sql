
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.role::text IN ('training_facilitator','lda','manager','administrator')
  )
$$;
CREATE OR REPLACE FUNCTION public.my_trainee_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT t.id FROM public.trainees t WHERE t.user_id = auth.uid() LIMIT 1
$$;
