-- Create enums
CREATE TYPE public.app_role AS ENUM ('founder', 'doer', 'doing_team', 'admin');
CREATE TYPE public.founder_category AS ENUM ('A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'D1', 'D2', 'D3', 'E1', 'E2', 'E3', 'R1', 'R2', 'R3');
CREATE TYPE public.playbook_status AS ENUM ('to_be_briefed', 'briefed_underway', 'completed', 'awaiting_brief');
CREATE TYPE public.project_status AS ENUM ('active', 'completed', 'on_hold', 'cancelled');

-- Blueprint Steps (The 7 static steps)
CREATE TABLE public.blueprint_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  step_number INTEGER NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  role public.app_role NOT NULL DEFAULT 'founder',
  founder_category public.founder_category,
  avatar_url TEXT,
  business_brief JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Master Playbooks (The Library)
CREATE TABLE public.master_playbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT,
  default_blueprint_step UUID REFERENCES public.blueprint_steps(id),
  is_recommended_for public.founder_category[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- User Playbooks (Active instances)
CREATE TABLE public.user_playbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  playbook_id UUID NOT NULL REFERENCES public.master_playbooks(id) ON DELETE CASCADE,
  status public.playbook_status NOT NULL DEFAULT 'to_be_briefed',
  brief_content JSONB,
  output_link TEXT,
  founder_rating INTEGER CHECK (founder_rating >= 1 AND founder_rating <= 5),
  founder_feedback TEXT,
  assigned_doer UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Doing Projects (ClickUp integration placeholder)
CREATE TABLE public.doing_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  external_id TEXT,
  status public.project_status NOT NULL DEFAULT 'active',
  assigned_doer UUID REFERENCES public.profiles(id),
  assigned_team_member UUID REFERENCES public.profiles(id),
  user_playbook_id UUID REFERENCES public.user_playbooks(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Messages
CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.doing_projects(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  content TEXT NOT NULL,
  parent_message_id UUID REFERENCES public.messages(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.blueprint_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_playbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_playbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doing_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Blueprint Steps policies (public read)
CREATE POLICY "Blueprint steps are viewable by everyone" ON public.blueprint_steps FOR SELECT USING (true);

-- Profiles policies
CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Doers and team can view all profiles" ON public.profiles FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('doer', 'doing_team', 'admin'))
);

-- Master Playbooks policies (public read)
CREATE POLICY "Master playbooks are viewable by authenticated users" ON public.master_playbooks FOR SELECT TO authenticated USING (true);

-- User Playbooks policies
CREATE POLICY "Founders can view their own playbooks" ON public.user_playbooks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Founders can insert their own playbooks" ON public.user_playbooks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Founders can update their own playbooks" ON public.user_playbooks FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Doers can view assigned playbooks" ON public.user_playbooks FOR SELECT USING (assigned_doer = auth.uid());
CREATE POLICY "Doers can update assigned playbooks" ON public.user_playbooks FOR UPDATE USING (assigned_doer = auth.uid());

-- Doing Projects policies
CREATE POLICY "Users can view their assigned projects" ON public.doing_projects FOR SELECT USING (
  assigned_doer = auth.uid() OR assigned_team_member = auth.uid()
);
CREATE POLICY "Team can view all projects" ON public.doing_projects FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('doing_team', 'admin'))
);

-- Messages policies
CREATE POLICY "Users can view messages in their projects" ON public.messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.doing_projects WHERE id = project_id AND (assigned_doer = auth.uid() OR assigned_team_member = auth.uid()))
);
CREATE POLICY "Users can insert messages in their projects" ON public.messages FOR INSERT WITH CHECK (
  sender_id = auth.uid() AND
  EXISTS (SELECT 1 FROM public.doing_projects WHERE id = project_id AND (assigned_doer = auth.uid() OR assigned_team_member = auth.uid()))
);

-- Create function to handle new users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    COALESCE((new.raw_user_meta_data ->> 'role')::public.app_role, 'founder')
  );
  RETURN new;
END;
$$;

-- Create trigger for new users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Seed blueprint steps
INSERT INTO public.blueprint_steps (step_number, title, description) VALUES
  (1, 'Attract Traffic', 'Drive targeted visitors to your business through organic and paid channels'),
  (2, 'Capture Leads', 'Convert traffic into leads with compelling offers and landing pages'),
  (3, 'Nurture Leads', 'Build relationships through email sequences and valuable content'),
  (4, 'Convert Sales', 'Transform leads into paying customers with strategic sales processes'),
  (5, 'Deliver Value', 'Exceed expectations with exceptional product and service delivery'),
  (6, 'Upsell & Cross-sell', 'Increase customer lifetime value with relevant additional offers'),
  (7, 'Referrals', 'Turn happy customers into brand advocates who bring new business');

-- Seed master playbooks
INSERT INTO public.master_playbooks (title, description, video_url, default_blueprint_step, is_recommended_for) VALUES
  ('Organic Social Strategy', 'Build a consistent social media presence that attracts your ideal clients organically', 'https://example.com/organic-social', (SELECT id FROM public.blueprint_steps WHERE step_number = 1), ARRAY['A1', 'A2', 'B1']::public.founder_category[]),
  ('Paid Ads Mastery', 'Create high-converting ad campaigns on Meta and Google to scale your reach', 'https://example.com/paid-ads', (SELECT id FROM public.blueprint_steps WHERE step_number = 1), ARRAY['A1', 'C1', 'C2']::public.founder_category[]),
  ('Email Nurture Sequence', 'Craft automated email sequences that build trust and drive conversions', 'https://example.com/email-nurture', (SELECT id FROM public.blueprint_steps WHERE step_number = 3), ARRAY['A1', 'A2', 'A3', 'B1', 'B2']::public.founder_category[]);