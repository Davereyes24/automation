-- Allow admins to update doing_projects (for reassigning doers)
CREATE POLICY "Admins can update doing_projects" 
ON public.doing_projects 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM profiles 
  WHERE profiles.id = auth.uid() 
  AND profiles.role = 'admin'
));