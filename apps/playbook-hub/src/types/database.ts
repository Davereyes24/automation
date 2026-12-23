export type AppRole = 'founder' | 'doer' | 'doing_team' | 'admin';
export type FounderCategory = 'A1' | 'A2' | 'A3' | 'B1' | 'B2' | 'B3' | 'C1' | 'C2' | 'C3' | 'D1' | 'D2' | 'D3' | 'E1' | 'E2' | 'E3' | 'R1' | 'R2' | 'R3';
export type PlaybookStatus = 'to_be_briefed' | 'briefed_underway' | 'completed' | 'awaiting_brief';
export type ProjectStatus = 'active' | 'completed' | 'on_hold' | 'cancelled';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: AppRole;
  founder_category: FounderCategory | null;
  avatar_url: string | null;
  business_brief: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface BlueprintStep {
  id: string;
  step_number: number;
  title: string;
  description: string | null;
  created_at: string;
}

export interface MasterPlaybook {
  id: string;
  title: string;
  description: string | null;
  video_url: string | null;
  default_blueprint_step: string | null;
  is_recommended_for: FounderCategory[];
  created_at: string;
  updated_at: string;
}

export interface UserPlaybook {
  id: string;
  user_id: string;
  playbook_id: string;
  status: PlaybookStatus;
  brief_content: Record<string, unknown> | null;
  output_link: string | null;
  founder_rating: number | null;
  founder_feedback: string | null;
  assigned_doer: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  playbook?: MasterPlaybook;
  user?: Profile;
}

export interface DoingProject {
  id: string;
  title: string;
  external_id: string | null;
  status: ProjectStatus;
  assigned_doer: string | null;
  assigned_team_member: string | null;
  user_playbook_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  project_id: string;
  sender_id: string;
  content: string;
  parent_message_id: string | null;
  created_at: string;
  sender?: Profile;
}
