-- Allow users to delete their own playbooks
CREATE POLICY "Founders can delete their own playbooks" 
ON public.user_playbooks 
FOR DELETE 
USING (auth.uid() = user_id);