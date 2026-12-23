-- Create doing_teams table
CREATE TABLE public.doing_teams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  typeform_url TEXT,
  image_url TEXT,
  blueprint_step_id UUID REFERENCES public.blueprint_steps(id),
  display_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create user_team_requests table to track requests
CREATE TABLE public.user_team_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.doing_teams(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'briefed_underway', 'completed')),
  brief_content JSONB,
  output_link TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id, team_id)
);

-- Enable RLS
ALTER TABLE public.doing_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_team_requests ENABLE ROW LEVEL SECURITY;

-- Doing teams are readable by all authenticated users
CREATE POLICY "Anyone can view doing teams"
  ON public.doing_teams FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Admins can manage doing teams
CREATE POLICY "Admins can manage doing teams"
  ON public.doing_teams FOR ALL
  TO authenticated
  USING (public.get_user_role(auth.uid()) = 'admin')
  WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

-- Users can view their own team requests
CREATE POLICY "Users can view own team requests"
  ON public.user_team_requests FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can create their own team requests
CREATE POLICY "Users can create own team requests"
  ON public.user_team_requests FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own team requests
CREATE POLICY "Users can update own team requests"
  ON public.user_team_requests FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Admins and doing_team can view all requests
CREATE POLICY "Admins and doing_team can view all requests"
  ON public.user_team_requests FOR SELECT
  TO authenticated
  USING (public.get_user_role(auth.uid()) IN ('admin', 'doing_team', 'doer'));

-- Update timestamp triggers
CREATE TRIGGER update_doing_teams_updated_at
  BEFORE UPDATE ON public.doing_teams
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_team_requests_updated_at
  BEFORE UPDATE ON public.user_team_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert some sample doing teams
INSERT INTO public.doing_teams (name, description, typeform_url, display_order) VALUES
('Website Doing Team (non-eComm)', 'Professional website design and development for service businesses, coaches, and consultants.', 'https://typeform.com/to/website-non-ecomm', 1),
('Website Doing Team (eCommerce)', 'E-commerce website development with shopping cart, payment integration, and product management.', 'https://typeform.com/to/website-ecomm', 2),
('Social Media Doing Team', 'Complete social media management including content creation, scheduling, and engagement.', 'https://typeform.com/to/social-media', 3),
('Marketing Funnel Doing Team', 'Build high-converting marketing funnels with landing pages, email sequences, and automation.', 'https://typeform.com/to/marketing-funnel', 4),
('Online Course Doing Team', 'Create and launch professional online courses with video production and LMS setup.', 'https://typeform.com/to/online-course', 5);