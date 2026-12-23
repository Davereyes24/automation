-- First, drop the trigger that depends on the founder_category column
DROP TRIGGER IF EXISTS on_founder_category_set ON public.profiles;

-- Now change founder_category column from enum to TEXT to allow dynamic category codes
ALTER TABLE public.profiles 
  ALTER COLUMN founder_category TYPE TEXT USING founder_category::TEXT;

-- Recreate the trigger for seeding founder playbooks
-- This trigger seeds playbooks when a founder's category is set
CREATE OR REPLACE FUNCTION public.seed_founder_playbooks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Only trigger for founders with a category when category changes
  IF NEW.role = 'founder' AND NEW.founder_category IS NOT NULL AND 
     (OLD IS NULL OR OLD.founder_category IS DISTINCT FROM NEW.founder_category) THEN
    -- Insert all recommended playbooks for this founder's category
    INSERT INTO public.user_playbooks (user_id, playbook_id, status, assigned_doer)
    SELECT 
      NEW.id,
      mp.id,
      'to_be_briefed',
      NEW.assigned_doer
    FROM public.master_playbooks mp
    WHERE NEW.founder_category = ANY(mp.recommended_categories)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

-- Recreate the trigger
CREATE TRIGGER on_founder_category_set
  AFTER INSERT OR UPDATE OF founder_category ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.seed_founder_playbooks();