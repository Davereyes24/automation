-- Add a column to track when doer last viewed their assignments
ALTER TABLE public.user_playbooks 
ADD COLUMN IF NOT EXISTS doer_viewed_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Add index for efficient querying
CREATE INDEX IF NOT EXISTS idx_user_playbooks_doer_viewed 
ON public.user_playbooks(assigned_doer, doer_viewed_at);