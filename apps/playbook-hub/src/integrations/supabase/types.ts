export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      blueprint_steps: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          step_number: number
          title: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          step_number: number
          title: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          step_number?: number
          title?: string
        }
        Relationships: []
      }
      direct_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      doing_projects: {
        Row: {
          assigned_doer: string | null
          assigned_team_id: string | null
          assigned_team_member: string | null
          brief_answers: Json | null
          created_at: string | null
          external_id: string | null
          founder_id: string | null
          id: string
          output_link: string | null
          status: Database["public"]["Enums"]["project_status"]
          title: string
          updated_at: string | null
          user_playbook_id: string | null
        }
        Insert: {
          assigned_doer?: string | null
          assigned_team_id?: string | null
          assigned_team_member?: string | null
          brief_answers?: Json | null
          created_at?: string | null
          external_id?: string | null
          founder_id?: string | null
          id?: string
          output_link?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          title: string
          updated_at?: string | null
          user_playbook_id?: string | null
        }
        Update: {
          assigned_doer?: string | null
          assigned_team_id?: string | null
          assigned_team_member?: string | null
          brief_answers?: Json | null
          created_at?: string | null
          external_id?: string | null
          founder_id?: string | null
          id?: string
          output_link?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          title?: string
          updated_at?: string | null
          user_playbook_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "doing_projects_assigned_doer_fkey"
            columns: ["assigned_doer"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doing_projects_assigned_team_id_fkey"
            columns: ["assigned_team_id"]
            isOneToOne: false
            referencedRelation: "doing_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doing_projects_assigned_team_member_fkey"
            columns: ["assigned_team_member"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doing_projects_user_playbook_id_fkey"
            columns: ["user_playbook_id"]
            isOneToOne: false
            referencedRelation: "user_playbooks"
            referencedColumns: ["id"]
          },
        ]
      }
      doing_teams: {
        Row: {
          blueprint_step_id: string | null
          briefing_questions: Json | null
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          image_url: string | null
          is_active: boolean | null
          name: string
          team_leader_id: string | null
          typeform_url: string | null
          updated_at: string | null
        }
        Insert: {
          blueprint_step_id?: string | null
          briefing_questions?: Json | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name: string
          team_leader_id?: string | null
          typeform_url?: string | null
          updated_at?: string | null
        }
        Update: {
          blueprint_step_id?: string | null
          briefing_questions?: Json | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name?: string
          team_leader_id?: string | null
          typeform_url?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "doing_teams_blueprint_step_id_fkey"
            columns: ["blueprint_step_id"]
            isOneToOne: false
            referencedRelation: "blueprint_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doing_teams_team_leader_id_fkey"
            columns: ["team_leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_categories: {
        Row: {
          code: string
          created_at: string | null
          description: string | null
          id: string
          industry: string
          stage: string
          updated_at: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          description?: string | null
          id?: string
          industry: string
          stage: string
          updated_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          description?: string | null
          id?: string
          industry?: string
          stage?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      master_playbooks: {
        Row: {
          assigned_team_id: string | null
          briefing_questions: Json | null
          created_at: string | null
          default_blueprint_step: string | null
          description: string | null
          id: string
          is_recommended_for:
            | Database["public"]["Enums"]["founder_category"][]
            | null
          recommended_categories: string[] | null
          suggested_build_order: number | null
          title: string
          updated_at: string | null
          video_url: string | null
        }
        Insert: {
          assigned_team_id?: string | null
          briefing_questions?: Json | null
          created_at?: string | null
          default_blueprint_step?: string | null
          description?: string | null
          id?: string
          is_recommended_for?:
            | Database["public"]["Enums"]["founder_category"][]
            | null
          recommended_categories?: string[] | null
          suggested_build_order?: number | null
          title: string
          updated_at?: string | null
          video_url?: string | null
        }
        Update: {
          assigned_team_id?: string | null
          briefing_questions?: Json | null
          created_at?: string | null
          default_blueprint_step?: string | null
          description?: string | null
          id?: string
          is_recommended_for?:
            | Database["public"]["Enums"]["founder_category"][]
            | null
          recommended_categories?: string[] | null
          suggested_build_order?: number | null
          title?: string
          updated_at?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "master_playbooks_assigned_team_id_fkey"
            columns: ["assigned_team_id"]
            isOneToOne: false
            referencedRelation: "doing_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "master_playbooks_default_blueprint_step_fkey"
            columns: ["default_blueprint_step"]
            isOneToOne: false
            referencedRelation: "blueprint_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reads: {
        Row: {
          id: string
          message_id: string
          read_at: string
          user_id: string
        }
        Insert: {
          id?: string
          message_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          id?: string
          message_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reads_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_name: string | null
          attachment_type: string | null
          attachment_url: string | null
          content: string
          created_at: string | null
          id: string
          parent_message_id: string | null
          project_id: string
          sender_id: string
        }
        Insert: {
          attachment_name?: string | null
          attachment_type?: string | null
          attachment_url?: string | null
          content: string
          created_at?: string | null
          id?: string
          parent_message_id?: string | null
          project_id: string
          sender_id: string
        }
        Update: {
          attachment_name?: string | null
          attachment_type?: string | null
          attachment_url?: string | null
          content?: string
          created_at?: string | null
          id?: string
          parent_message_id?: string | null
          project_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_parent_message_id_fkey"
            columns: ["parent_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "doing_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          link: string | null
          message: string
          read: boolean
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          link?: string | null
          message: string
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      playbook_brief_schemas: {
        Row: {
          created_at: string | null
          form_type: string
          id: string
          playbook_id: string
          schema: Json
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          form_type: string
          id?: string
          playbook_id: string
          schema?: Json
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          form_type?: string
          id?: string
          playbook_id?: string
          schema?: Json
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "playbook_brief_schemas_playbook_id_fkey"
            columns: ["playbook_id"]
            isOneToOne: false
            referencedRelation: "master_playbooks"
            referencedColumns: ["id"]
          },
        ]
      }
      playbook_category_orders: {
        Row: {
          category_code: string
          created_at: string
          display_order: number
          id: string
          is_optional: boolean | null
          playbook_id: string
        }
        Insert: {
          category_code: string
          created_at?: string
          display_order: number
          id?: string
          is_optional?: boolean | null
          playbook_id: string
        }
        Update: {
          category_code?: string
          created_at?: string
          display_order?: number
          id?: string
          is_optional?: boolean | null
          playbook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playbook_category_orders_playbook_id_fkey"
            columns: ["playbook_id"]
            isOneToOne: false
            referencedRelation: "master_playbooks"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          assigned_doer: string | null
          avatar_url: string | null
          business_brief: Json | null
          created_at: string | null
          email: string
          founder_category: string | null
          full_name: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string | null
        }
        Insert: {
          assigned_doer?: string | null
          avatar_url?: string | null
          business_brief?: Json | null
          created_at?: string | null
          email: string
          founder_category?: string | null
          full_name?: string | null
          id: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
        }
        Update: {
          assigned_doer?: string | null
          avatar_url?: string | null
          business_brief?: Json | null
          created_at?: string | null
          email?: string
          founder_category?: string | null
          full_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_assigned_doer_fkey"
            columns: ["assigned_doer"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          project_id: string
          read_status: boolean
          sender_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          project_id: string
          read_status?: boolean
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          project_id?: string
          read_status?: boolean
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "doing_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          team_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "doing_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_playbooks: {
        Row: {
          assigned_doer: string | null
          brief_content: Json | null
          created_at: string | null
          doer_viewed_at: string | null
          founder_feedback: string | null
          founder_rating: number | null
          id: string
          output_link: string | null
          playbook_id: string
          status: Database["public"]["Enums"]["playbook_status"]
          updated_at: string | null
          user_id: string
        }
        Insert: {
          assigned_doer?: string | null
          brief_content?: Json | null
          created_at?: string | null
          doer_viewed_at?: string | null
          founder_feedback?: string | null
          founder_rating?: number | null
          id?: string
          output_link?: string | null
          playbook_id: string
          status?: Database["public"]["Enums"]["playbook_status"]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          assigned_doer?: string | null
          brief_content?: Json | null
          created_at?: string | null
          doer_viewed_at?: string | null
          founder_feedback?: string | null
          founder_rating?: number | null
          id?: string
          output_link?: string | null
          playbook_id?: string
          status?: Database["public"]["Enums"]["playbook_status"]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_playbooks_assigned_doer_fkey"
            columns: ["assigned_doer"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_playbooks_playbook_id_fkey"
            columns: ["playbook_id"]
            isOneToOne: false
            referencedRelation: "master_playbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_playbooks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_team_requests: {
        Row: {
          brief_content: Json | null
          created_at: string | null
          id: string
          output_link: string | null
          status: string
          team_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          brief_content?: Json | null
          created_at?: string | null
          id?: string
          output_link?: string | null
          status?: string
          team_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          brief_content?: Json | null
          created_at?: string | null
          id?: string
          output_link?: string | null
          status?: string
          team_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_team_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "doing_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_team_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_assigned_doer: { Args: { _user_id: string }; Returns: string }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "founder" | "doer" | "doing_team" | "admin"
      founder_category:
        | "A1"
        | "A2"
        | "A3"
        | "B1"
        | "B2"
        | "B3"
        | "C1"
        | "C2"
        | "C3"
        | "D1"
        | "D2"
        | "D3"
        | "E1"
        | "E2"
        | "E3"
        | "R1"
        | "R2"
        | "R3"
      playbook_status:
        | "to_be_briefed"
        | "briefed_underway"
        | "completed"
        | "awaiting_brief"
      project_status: "active" | "completed" | "on_hold" | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["founder", "doer", "doing_team", "admin"],
      founder_category: [
        "A1",
        "A2",
        "A3",
        "B1",
        "B2",
        "B3",
        "C1",
        "C2",
        "C3",
        "D1",
        "D2",
        "D3",
        "E1",
        "E2",
        "E3",
        "R1",
        "R2",
        "R3",
      ],
      playbook_status: [
        "to_be_briefed",
        "briefed_underway",
        "completed",
        "awaiting_brief",
      ],
      project_status: ["active", "completed", "on_hold", "cancelled"],
    },
  },
} as const
