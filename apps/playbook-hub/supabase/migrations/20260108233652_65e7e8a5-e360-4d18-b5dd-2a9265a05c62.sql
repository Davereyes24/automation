
-- Create founder_categories table for dynamic category management
CREATE TABLE public.founder_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  industry TEXT NOT NULL,
  stage TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.founder_categories ENABLE ROW LEVEL SECURITY;

-- RLS policies for founder_categories
CREATE POLICY "Anyone can view founder categories" ON public.founder_categories
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage founder categories" ON public.founder_categories
  FOR ALL USING (get_user_role(auth.uid()) = 'admin')
  WITH CHECK (get_user_role(auth.uid()) = 'admin');

-- Add updated_at trigger
CREATE TRIGGER update_founder_categories_updated_at
  BEFORE UPDATE ON public.founder_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add new columns to master_playbooks
ALTER TABLE public.master_playbooks 
  ADD COLUMN IF NOT EXISTS recommended_categories TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS suggested_build_order INTEGER DEFAULT 100,
  ADD COLUMN IF NOT EXISTS briefing_questions JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS assigned_team_id UUID REFERENCES public.doing_teams(id);

-- Seed the 18 core founder categories (6 industries x 3 stages)
INSERT INTO public.founder_categories (code, industry, stage, description) VALUES
  ('A1', 'Marketing Agency', 'Hustler', 'Marketing agency founders just getting started'),
  ('A2', 'Marketing Agency', 'Builder', 'Marketing agency founders scaling their business'),
  ('A3', 'Marketing Agency', 'Scaler', 'Marketing agency founders at growth stage'),
  ('C1', 'Coach / Consultant', 'Hustler', 'Coaches and consultants just getting started'),
  ('C2', 'Coach / Consultant', 'Builder', 'Coaches and consultants scaling their business'),
  ('C3', 'Coach / Consultant', 'Scaler', 'Coaches and consultants at growth stage'),
  ('E1', 'eCommerce', 'Hustler', 'eCommerce founders just getting started'),
  ('E2', 'eCommerce', 'Builder', 'eCommerce founders scaling their business'),
  ('E3', 'eCommerce', 'Scaler', 'eCommerce founders at growth stage'),
  ('L1', 'Local Services', 'Hustler', 'Local services businesses just getting started'),
  ('L2', 'Local Services', 'Builder', 'Local services businesses scaling'),
  ('L3', 'Local Services', 'Scaler', 'Local services businesses at growth stage'),
  ('P1', 'Professional Services', 'Hustler', 'Professional services just getting started'),
  ('P2', 'Professional Services', 'Builder', 'Professional services scaling'),
  ('P3', 'Professional Services', 'Scaler', 'Professional services at growth stage'),
  ('R1', 'Real Estate', 'Hustler', 'Real estate professionals just getting started'),
  ('R2', 'Real Estate', 'Builder', 'Real estate professionals scaling'),
  ('R3', 'Real Estate', 'Scaler', 'Real estate professionals at growth stage')
ON CONFLICT (code) DO NOTHING;

-- Create function to seed playbooks for new founders
CREATE OR REPLACE FUNCTION public.seed_founder_playbooks()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only trigger for founders with a category
  IF NEW.role = 'founder' AND NEW.founder_category IS NOT NULL THEN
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
$$;

-- Create trigger to auto-seed playbooks when founder category is set
CREATE TRIGGER on_founder_category_set
  AFTER INSERT OR UPDATE OF founder_category ON public.profiles
  FOR EACH ROW
  WHEN (NEW.role = 'founder' AND NEW.founder_category IS NOT NULL)
  EXECUTE FUNCTION public.seed_founder_playbooks();

-- Seed some example playbooks with category mappings and build order
-- Cart Abandonment (eCommerce only)
INSERT INTO public.master_playbooks (title, description, recommended_categories, suggested_build_order, default_blueprint_step)
SELECT 
  'Cart Abandonment Sequence',
  'Recover lost sales with automated cart abandonment emails',
  ARRAY['E1', 'E2', 'E3'],
  1,
  bs.id
FROM public.blueprint_steps bs WHERE bs.step_number = 4
ON CONFLICT DO NOTHING;

-- Open House Lead Form (Real Estate only)  
INSERT INTO public.master_playbooks (title, description, recommended_categories, suggested_build_order, default_blueprint_step)
SELECT 
  'Open House Lead Form',
  'Capture leads at open house events with optimized forms',
  ARRAY['R1', 'R2', 'R3'],
  1,
  bs.id
FROM public.blueprint_steps bs WHERE bs.step_number = 2
ON CONFLICT DO NOTHING;

-- Update existing playbooks with build order
UPDATE public.master_playbooks SET suggested_build_order = 1 WHERE title ILIKE '%funnel%';
UPDATE public.master_playbooks SET suggested_build_order = 2 WHERE title ILIKE '%ads%' OR title ILIKE '%meta%';
UPDATE public.master_playbooks SET suggested_build_order = 3 WHERE title ILIKE '%email%';
UPDATE public.master_playbooks SET suggested_build_order = 4 WHERE title ILIKE '%website%';
UPDATE public.master_playbooks SET suggested_build_order = 5 WHERE title ILIKE '%social%';
