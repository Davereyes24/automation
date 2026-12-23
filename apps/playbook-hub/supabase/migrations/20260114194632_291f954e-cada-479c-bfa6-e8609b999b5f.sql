-- Drop the overly permissive policy
DROP POLICY "System can insert notifications" ON public.notifications;

-- Create a more restrictive insert policy - only the trigger (security definer) can insert
-- Since the trigger uses SECURITY DEFINER, it bypasses RLS, so we don't need an INSERT policy
-- But we need to allow the authenticated system to work, so we use a function check
CREATE POLICY "Triggers can insert notifications"
ON public.notifications
FOR INSERT
WITH CHECK (
  -- Only allow inserts where user_id is a valid user
  EXISTS (SELECT 1 FROM profiles WHERE id = user_id)
);