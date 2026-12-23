-- Step 1: Add team_leader_id column to doing_teams
ALTER TABLE public.doing_teams 
ADD COLUMN team_leader_id UUID REFERENCES public.profiles(id);

-- Step 2: Add briefing_questions column to doing_teams (for team-specific questions)
ALTER TABLE public.doing_teams 
ADD COLUMN briefing_questions JSONB DEFAULT '[]'::jsonb;

-- Step 3: Create team_members table for team-member relationships
CREATE TABLE public.team_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  team_id UUID NOT NULL REFERENCES public.doing_teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(team_id, user_id)
);

-- Enable RLS on team_members
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- RLS policies for team_members
CREATE POLICY "Team members can view their own memberships"
ON public.team_members FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Team leaders can view their team members"
ON public.team_members FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.doing_teams dt
    WHERE dt.id = team_members.team_id
    AND dt.team_leader_id = auth.uid()
  )
);

CREATE POLICY "Admins can manage team members"
ON public.team_members FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin')
WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

CREATE POLICY "Doing team role can view all team members"
ON public.team_members FOR SELECT
USING (public.get_user_role(auth.uid()) = 'doing_team');

-- Step 4: Add columns to doing_projects for team routing
ALTER TABLE public.doing_projects 
ADD COLUMN assigned_team_id UUID REFERENCES public.doing_teams(id),
ADD COLUMN brief_answers JSONB DEFAULT '{}'::jsonb;

-- Step 5: Add RLS policy for team leaders to see projects assigned to their team
CREATE POLICY "Team leaders can view their team projects"
ON public.doing_projects FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.doing_teams dt
    WHERE dt.id = doing_projects.assigned_team_id
    AND dt.team_leader_id = auth.uid()
  )
);

-- Team leaders can update projects in their team (for assignment)
CREATE POLICY "Team leaders can update their team projects"
ON public.doing_projects FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.doing_teams dt
    WHERE dt.id = doing_projects.assigned_team_id
    AND dt.team_leader_id = auth.uid()
  )
);

-- Step 6: Add INSERT policy for doing_projects (for creating briefs)
CREATE POLICY "Authenticated users can create projects"
ON public.doing_projects FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- Step 7: Update doing_teams view policy to allow team leaders
CREATE POLICY "Team leaders can view their own team"
ON public.doing_teams FOR SELECT
USING (team_leader_id = auth.uid());