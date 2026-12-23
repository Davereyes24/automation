-- Allow assigned doers to update projects assigned to them
CREATE POLICY "Assigned doers can update their projects"
ON public.doing_projects
FOR UPDATE
USING (assigned_doer = auth.uid())
WITH CHECK (assigned_doer = auth.uid());