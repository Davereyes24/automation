-- Allow doing_team members to update any project assigned to teams they are part of
CREATE POLICY "Doing team members can update projects"
ON public.doing_projects
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('doing_team', 'admin')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('doing_team', 'admin')
  )
);