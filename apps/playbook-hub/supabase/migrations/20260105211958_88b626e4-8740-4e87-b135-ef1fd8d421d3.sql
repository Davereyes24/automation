-- Drop the problematic policy
DROP POLICY IF EXISTS "Founders can view their assigned doer profile" ON profiles;

-- Create a security definer function to get the assigned doer without triggering RLS
CREATE OR REPLACE FUNCTION public.get_user_assigned_doer(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT assigned_doer FROM public.profiles WHERE id = _user_id
$$;

-- Recreate the policy using the function
CREATE POLICY "Founders can view their assigned doer profile"
ON profiles FOR SELECT
USING (id = get_user_assigned_doer(auth.uid()));