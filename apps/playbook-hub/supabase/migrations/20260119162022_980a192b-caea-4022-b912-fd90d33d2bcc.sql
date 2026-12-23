DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'doing_projects'
      AND policyname = 'Founders can cancel their own projects'
  ) THEN
    CREATE POLICY "Founders can cancel their own projects"
    ON public.doing_projects
    FOR UPDATE
    USING (founder_id = auth.uid())
    WITH CHECK (founder_id = auth.uid() AND status = 'cancelled');
  END IF;
END $$;