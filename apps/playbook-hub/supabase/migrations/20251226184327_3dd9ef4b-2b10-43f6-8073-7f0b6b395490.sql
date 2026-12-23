-- Allow admins to view all user_playbooks
CREATE POLICY "Admins can view all playbooks" 
ON public.user_playbooks 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM profiles 
  WHERE profiles.id = auth.uid() 
  AND profiles.role = 'admin'
));

-- Allow admins to update all user_playbooks (for assigning doers)
CREATE POLICY "Admins can update all playbooks" 
ON public.user_playbooks 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM profiles 
  WHERE profiles.id = auth.uid() 
  AND profiles.role = 'admin'
));

-- Allow admins to view all profiles
CREATE POLICY "Admins can view all profiles" 
ON public.profiles 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM profiles p
  WHERE p.id = auth.uid() 
  AND p.role = 'admin'
));

-- Allow admins to update user roles
CREATE POLICY "Admins can update all profiles" 
ON public.profiles 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM profiles p
  WHERE p.id = auth.uid() 
  AND p.role = 'admin'
));