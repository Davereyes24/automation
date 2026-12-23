-- Add assigned_doer column to profiles table for founder-doer assignments
ALTER TABLE public.profiles 
ADD COLUMN assigned_doer uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX idx_profiles_assigned_doer ON public.profiles(assigned_doer);