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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          description: string
          icon: string
          id: string
          key: string
          kind: string
          name: string
          sort_order: number
          streak_threshold: number | null
          xp_threshold: number | null
        }
        Insert: {
          description: string
          icon?: string
          id?: string
          key: string
          kind?: string
          name: string
          sort_order?: number
          streak_threshold?: number | null
          xp_threshold?: number | null
        }
        Update: {
          description?: string
          icon?: string
          id?: string
          key?: string
          kind?: string
          name?: string
          sort_order?: number
          streak_threshold?: number | null
          xp_threshold?: number | null
        }
        Relationships: []
      }
      action_queue_items: {
        Row: {
          assignee_id: string | null
          checklist: Json
          cohort_id: string | null
          created_at: string
          days_at_level: number
          detail: string | null
          documentation: string | null
          due_date: string
          ews_flag_id: string | null
          id: string
          item_type: string
          level: string | null
          priority: number
          protocol: string | null
          reassess_date: string | null
          status: string
          title: string
          trainee_id: string | null
        }
        Insert: {
          assignee_id?: string | null
          checklist?: Json
          cohort_id?: string | null
          created_at?: string
          days_at_level?: number
          detail?: string | null
          documentation?: string | null
          due_date?: string
          ews_flag_id?: string | null
          id?: string
          item_type: string
          level?: string | null
          priority?: number
          protocol?: string | null
          reassess_date?: string | null
          status?: string
          title: string
          trainee_id?: string | null
        }
        Update: {
          assignee_id?: string | null
          checklist?: Json
          cohort_id?: string | null
          created_at?: string
          days_at_level?: number
          detail?: string | null
          documentation?: string | null
          due_date?: string
          ews_flag_id?: string | null
          id?: string
          item_type?: string
          level?: string | null
          priority?: number
          protocol?: string | null
          reassess_date?: string | null
          status?: string
          title?: string
          trainee_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "action_queue_items_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_queue_items_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_queue_items_ews_flag_id_fkey"
            columns: ["ews_flag_id"]
            isOneToOne: false
            referencedRelation: "ews_flags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_queue_items_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_questions: {
        Row: {
          acceptance_criteria: string
          active: boolean
          content_status: string | null
          context_limits: string | null
          created_at: string
          day_number: number
          display_order: number
          example_needing_followup: string | null
          expected_answer_points: string
          followup_prompt: string | null
          id: string
          minutes: number | null
          question: string
          question_type: string
          source_basis: string | null
          topic: string
          updated_at: string
          week: number | null
          workbook_id: string
        }
        Insert: {
          acceptance_criteria: string
          active?: boolean
          content_status?: string | null
          context_limits?: string | null
          created_at?: string
          day_number: number
          display_order?: number
          example_needing_followup?: string | null
          expected_answer_points: string
          followup_prompt?: string | null
          id?: string
          minutes?: number | null
          question: string
          question_type: string
          source_basis?: string | null
          topic: string
          updated_at?: string
          week?: number | null
          workbook_id: string
        }
        Update: {
          acceptance_criteria?: string
          active?: boolean
          content_status?: string | null
          context_limits?: string | null
          created_at?: string
          day_number?: number
          display_order?: number
          example_needing_followup?: string | null
          expected_answer_points?: string
          followup_prompt?: string | null
          id?: string
          minutes?: number | null
          question?: string
          question_type?: string
          source_basis?: string | null
          topic?: string
          updated_at?: string
          week?: number | null
          workbook_id?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          active: boolean
          body: string
          created_at: string
          ends_on: string | null
          id: string
          kind: string
          link_url: string | null
          pinned: boolean
          starts_on: string
          title: string
        }
        Insert: {
          active?: boolean
          body: string
          created_at?: string
          ends_on?: string | null
          id?: string
          kind?: string
          link_url?: string | null
          pinned?: boolean
          starts_on?: string
          title: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          ends_on?: string | null
          id?: string
          kind?: string
          link_url?: string | null
          pinned?: boolean
          starts_on?: string
          title?: string
        }
        Relationships: []
      }
      app_feedback: {
        Row: {
          category: string
          created_at: string
          id: string
          message: string
          profile_id: string | null
          rating: number | null
          status: string
          trainee_id: string | null
        }
        Insert: {
          category?: string
          created_at?: string
          id?: string
          message: string
          profile_id?: string | null
          rating?: number | null
          status?: string
          trainee_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          message?: string
          profile_id?: string | null
          rating?: number | null
          status?: string
          trainee_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "app_feedback_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_feedback_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string | null
        }
        Insert: {
          key: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: []
      }
      attendance_records: {
        Row: {
          camera_on: boolean
          cohort_id: string
          day_number: number
          id: string
          participated: boolean
          recorded_on: string
          status: string
          trainee_id: string
          zoom_minutes: number
        }
        Insert: {
          camera_on?: boolean
          cohort_id: string
          day_number: number
          id?: string
          participated?: boolean
          recorded_on?: string
          status?: string
          trainee_id: string
          zoom_minutes?: number
        }
        Update: {
          camera_on?: boolean
          cohort_id?: string
          day_number?: number
          id?: string
          participated?: boolean
          recorded_on?: string
          status?: string
          trainee_id?: string
          zoom_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      behavioral_concerns: {
        Row: {
          author_id: string | null
          created_at: string
          id: string
          note: string
          resolved: boolean
          severity: string
          trainee_id: string
        }
        Insert: {
          author_id?: string | null
          created_at?: string
          id?: string
          note: string
          resolved?: boolean
          severity?: string
          trainee_id: string
        }
        Update: {
          author_id?: string | null
          created_at?: string
          id?: string
          note?: string
          resolved?: boolean
          severity?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "behavioral_concerns_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavioral_concerns_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      booster_completions: {
        Row: {
          booster_id: string
          completed_on: string
          created_at: string
          id: string
          measure_value: string | null
          trainee_id: string
          validation_reason: string | null
          validation_status: string
          workbook_id: string | null
          xp_awarded: number
        }
        Insert: {
          booster_id: string
          completed_on?: string
          created_at?: string
          id?: string
          measure_value?: string | null
          trainee_id: string
          validation_reason?: string | null
          validation_status?: string
          workbook_id?: string | null
          xp_awarded?: number
        }
        Update: {
          booster_id?: string
          completed_on?: string
          created_at?: string
          id?: string
          measure_value?: string | null
          trainee_id?: string
          validation_reason?: string | null
          validation_status?: string
          workbook_id?: string | null
          xp_awarded?: number
        }
        Relationships: [
          {
            foreignKeyName: "booster_completions_booster_id_fkey"
            columns: ["booster_id"]
            isOneToOne: false
            referencedRelation: "doer_boosters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booster_completions_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      cfu_attempts: {
        Row: {
          activity_question_id: string | null
          attempted_on: string
          correct_index: number
          created_at: string
          day_number: number | null
          id: string
          is_correct: boolean
          question: string
          response_text: string | null
          selected_index: number
          trainee_id: string
          validation_reason: string | null
          validation_status: string
          workbook_id: string | null
          xp_awarded: number
        }
        Insert: {
          activity_question_id?: string | null
          attempted_on?: string
          correct_index: number
          created_at?: string
          day_number?: number | null
          id?: string
          is_correct: boolean
          question: string
          response_text?: string | null
          selected_index: number
          trainee_id: string
          validation_reason?: string | null
          validation_status?: string
          workbook_id?: string | null
          xp_awarded?: number
        }
        Update: {
          activity_question_id?: string | null
          attempted_on?: string
          correct_index?: number
          created_at?: string
          day_number?: number | null
          id?: string
          is_correct?: boolean
          question?: string
          response_text?: string | null
          selected_index?: number
          trainee_id?: string
          validation_reason?: string | null
          validation_status?: string
          workbook_id?: string | null
          xp_awarded?: number
        }
        Relationships: [
          {
            foreignKeyName: "cfu_attempts_activity_question_id_fkey"
            columns: ["activity_question_id"]
            isOneToOne: false
            referencedRelation: "activity_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cfu_attempts_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_completions: {
        Row: {
          challenge_id: string
          completed_on: string
          created_at: string
          id: string
          proof: string | null
          trainee_id: string
          validation_reason: string | null
          validation_status: string
          workbook_id: string | null
          xp_awarded: number
        }
        Insert: {
          challenge_id: string
          completed_on?: string
          created_at?: string
          id?: string
          proof?: string | null
          trainee_id: string
          validation_reason?: string | null
          validation_status?: string
          workbook_id?: string | null
          xp_awarded?: number
        }
        Update: {
          challenge_id?: string
          completed_on?: string
          created_at?: string
          id?: string
          proof?: string | null
          trainee_id?: string
          validation_reason?: string | null
          validation_status?: string
          workbook_id?: string | null
          xp_awarded?: number
        }
        Relationships: [
          {
            foreignKeyName: "challenge_completions_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "mini_challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "challenge_completions_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_messages: {
        Row: {
          energy_level: string
          headline: string
          id: string
          message: string
          sort_order: number
        }
        Insert: {
          energy_level: string
          headline: string
          id?: string
          message: string
          sort_order?: number
        }
        Update: {
          energy_level?: string
          headline?: string
          id?: string
          message?: string
          sort_order?: number
        }
        Relationships: []
      }
      coaching_notes: {
        Row: {
          author_id: string | null
          author_name: string | null
          created_at: string
          id: string
          note: string
          trainee_id: string
        }
        Insert: {
          author_id?: string | null
          author_name?: string | null
          created_at?: string
          id?: string
          note: string
          trainee_id: string
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          created_at?: string
          id?: string
          note?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coaching_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaching_notes_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_days: {
        Row: {
          community_activities: string[]
          day_number: number
          facilitator_activities: string[]
          id: string
          learning_milestone: string
          objective: string
          phase: number
          phase_name: string
        }
        Insert: {
          community_activities?: string[]
          day_number: number
          facilitator_activities?: string[]
          id?: string
          learning_milestone: string
          objective: string
          phase: number
          phase_name: string
        }
        Update: {
          community_activities?: string[]
          day_number?: number
          facilitator_activities?: string[]
          id?: string
          learning_milestone?: string
          objective?: string
          phase?: number
          phase_name?: string
        }
        Relationships: []
      }
      cohorts: {
        Row: {
          created_at: string
          current_day: number
          facilitator_id: string | null
          id: string
          name: string
          start_date: string
          status: string
        }
        Insert: {
          created_at?: string
          current_day?: number
          facilitator_id?: string | null
          id?: string
          name: string
          start_date: string
          status?: string
        }
        Update: {
          created_at?: string
          current_day?: number
          facilitator_id?: string | null
          id?: string
          name?: string
          start_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohorts_facilitator_id_fkey"
            columns: ["facilitator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          message: string
          trainee_id: string
          xp: number
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          message: string
          trainee_id: string
          xp?: number
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          message?: string
          trainee_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_events_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      community_reactions: {
        Row: {
          created_at: string
          emoji: string
          event_id: string
          id: string
          trainee_id: string
        }
        Insert: {
          created_at?: string
          emoji?: string
          event_id: string
          id?: string
          trainee_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          event_id?: string
          id?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_reactions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "community_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_reactions_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_ai_reports: {
        Row: {
          amber_count: number
          generated_at: string
          green_count: number
          id: string
          model: string | null
          red_count: number
          report_date: string
          submissions_reviewed: number
          summary: string
        }
        Insert: {
          amber_count?: number
          generated_at?: string
          green_count?: number
          id?: string
          model?: string | null
          red_count?: number
          report_date: string
          submissions_reviewed?: number
          summary?: string
        }
        Update: {
          amber_count?: number
          generated_at?: string
          green_count?: number
          id?: string
          model?: string | null
          red_count?: number
          report_date?: string
          submissions_reviewed?: number
          summary?: string
        }
        Relationships: []
      }
      daily_checkins: {
        Row: {
          checkin_date: string
          created_at: string
          energy_level: string
          id: string
          trainee_id: string
        }
        Insert: {
          checkin_date?: string
          created_at?: string
          energy_level: string
          id?: string
          trainee_id: string
        }
        Update: {
          checkin_date?: string
          created_at?: string
          energy_level?: string
          id?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_checkins_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_reports: {
        Row: {
          blocked_text: string | null
          created_at: string
          done_text: string | null
          id: string
          kind: string
          next_text: string | null
          on_time: boolean
          report_date: string
          trainee_id: string
          updated_at: string
          xp_awarded: number
        }
        Insert: {
          blocked_text?: string | null
          created_at?: string
          done_text?: string | null
          id?: string
          kind: string
          next_text?: string | null
          on_time?: boolean
          report_date?: string
          trainee_id: string
          updated_at?: string
          xp_awarded?: number
        }
        Update: {
          blocked_text?: string | null
          created_at?: string
          done_text?: string | null
          id?: string
          kind?: string
          next_text?: string | null
          on_time?: boolean
          report_date?: string
          trainee_id?: string
          updated_at?: string
          xp_awarded?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_reports_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      doer_boosters: {
        Row: {
          acceptance_criteria: string | null
          action_text: string | null
          active: boolean
          category: string
          completion_prompt: string | null
          day_number: number | null
          description: string
          display_order: number
          focus: string | null
          followup_prompt: string | null
          id: string
          measure_label: string | null
          measure_type: string
          measure_unit: string | null
          minutes: number | null
          title: string
          why_it_matters: string | null
          workbook_id: string | null
          xp_reward: number
        }
        Insert: {
          acceptance_criteria?: string | null
          action_text?: string | null
          active?: boolean
          category: string
          completion_prompt?: string | null
          day_number?: number | null
          description: string
          display_order?: number
          focus?: string | null
          followup_prompt?: string | null
          id?: string
          measure_label?: string | null
          measure_type?: string
          measure_unit?: string | null
          minutes?: number | null
          title: string
          why_it_matters?: string | null
          workbook_id?: string | null
          xp_reward?: number
        }
        Update: {
          acceptance_criteria?: string | null
          action_text?: string | null
          active?: boolean
          category?: string
          completion_prompt?: string | null
          day_number?: number | null
          description?: string
          display_order?: number
          focus?: string | null
          followup_prompt?: string | null
          id?: string
          measure_label?: string | null
          measure_type?: string
          measure_unit?: string | null
          minutes?: number | null
          title?: string
          why_it_matters?: string | null
          workbook_id?: string | null
          xp_reward?: number
        }
        Relationships: []
      }
      engagement_scores: {
        Row: {
          community_posts: number
          engagement_score: number
          id: string
          pop_quiz_participation: number
          quiz_score: number | null
          quiz_taken: boolean
          recorded_on: string
          trainee_id: string
        }
        Insert: {
          community_posts?: number
          engagement_score?: number
          id?: string
          pop_quiz_participation?: number
          quiz_score?: number | null
          quiz_taken?: boolean
          recorded_on?: string
          trainee_id: string
        }
        Update: {
          community_posts?: number
          engagement_score?: number
          id?: string
          pop_quiz_participation?: number
          quiz_score?: number | null
          quiz_taken?: boolean
          recorded_on?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "engagement_scores_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      escalations: {
        Row: {
          cohort_id: string | null
          created_at: string
          decided_at: string | null
          decision: string | null
          decision_note: string | null
          id: string
          manager_id: string | null
          opened_on: string
          reason: string
          status: string
          trainee_id: string
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          decided_at?: string | null
          decision?: string | null
          decision_note?: string | null
          id?: string
          manager_id?: string | null
          opened_on?: string
          reason: string
          status?: string
          trainee_id: string
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          decided_at?: string | null
          decision?: string | null
          decision_note?: string | null
          id?: string
          manager_id?: string | null
          opened_on?: string
          reason?: string
          status?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "escalations_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escalations_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escalations_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      ews_compliance_events: {
        Row: {
          created_at: string
          effective_on: string
          event_type: string
          id: string
          notes: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          trainee_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          effective_on?: string
          event_type: string
          id?: string
          notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          trainee_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          effective_on?: string
          event_type?: string
          id?: string
          notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          trainee_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ews_compliance_events_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ews_compliance_events_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      ews_flags: {
        Row: {
          created_at: string
          id: string
          level: string
          reasons: string[]
          resolved: boolean
          score: number
          trainee_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          level: string
          reasons?: string[]
          resolved?: boolean
          score: number
          trainee_id: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string
          reasons?: string[]
          resolved?: boolean
          score?: number
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ews_flags_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      ews_rules: {
        Row: {
          description: string | null
          enabled: boolean
          id: string
          label: string
          points: number
          rule_key: string
          signal: string
          signal_cap: number
          signal_label: string
          sort_order: number
        }
        Insert: {
          description?: string | null
          enabled?: boolean
          id?: string
          label: string
          points?: number
          rule_key: string
          signal?: string
          signal_cap?: number
          signal_label?: string
          sort_order?: number
        }
        Update: {
          description?: string | null
          enabled?: boolean
          id?: string
          label?: string
          points?: number
          rule_key?: string
          signal?: string
          signal_cap?: number
          signal_label?: string
          sort_order?: number
        }
        Relationships: []
      }
      ews_score_history: {
        Row: {
          cohort_id: string | null
          created_at: string
          id: string
          level: string
          reasons: string[]
          recorded_on: string
          score: number
          trainee_id: string
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          id?: string
          level?: string
          reasons?: string[]
          recorded_on?: string
          score: number
          trainee_id: string
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          id?: string
          level?: string
          reasons?: string[]
          recorded_on?: string
          score?: number
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ews_score_history_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ews_score_history_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      ews_settings: {
        Row: {
          escalation_days: number
          id: boolean
          max_score: number
          red_min: number
          red_no_improvement_days: number
          updated_at: string
          yellow_min: number
        }
        Insert: {
          escalation_days?: number
          id?: boolean
          max_score?: number
          red_min?: number
          red_no_improvement_days?: number
          updated_at?: string
          yellow_min?: number
        }
        Update: {
          escalation_days?: number
          id?: boolean
          max_score?: number
          red_min?: number
          red_no_improvement_days?: number
          updated_at?: string
          yellow_min?: number
        }
        Relationships: []
      }
      interventions: {
        Row: {
          created_at: string
          ews_flag_id: string | null
          facilitator_id: string | null
          follow_up_date: string | null
          id: string
          intervention_type: string
          outcome: string | null
          status: string
          summary: string
          trainee_id: string
        }
        Insert: {
          created_at?: string
          ews_flag_id?: string | null
          facilitator_id?: string | null
          follow_up_date?: string | null
          id?: string
          intervention_type: string
          outcome?: string | null
          status?: string
          summary: string
          trainee_id: string
        }
        Update: {
          created_at?: string
          ews_flag_id?: string | null
          facilitator_id?: string | null
          follow_up_date?: string | null
          id?: string
          intervention_type?: string
          outcome?: string | null
          status?: string
          summary?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interventions_ews_flag_id_fkey"
            columns: ["ews_flag_id"]
            isOneToOne: false
            referencedRelation: "ews_flags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_facilitator_id_fkey"
            columns: ["facilitator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_activity_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          occurred_at: string
          screen: string
          trainee_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          occurred_at?: string
          screen: string
          trainee_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          occurred_at?: string
          screen?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learner_activity_events_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_preferences: {
        Row: {
          announcements: boolean
          booster_reminders: boolean
          font_size: string
          learning_reminders: boolean
          reflection_reminders: boolean
          trainee_id: string
          updated_at: string
        }
        Insert: {
          announcements?: boolean
          booster_reminders?: boolean
          font_size?: string
          learning_reminders?: boolean
          reflection_reminders?: boolean
          trainee_id: string
          updated_at?: string
        }
        Update: {
          announcements?: boolean
          booster_reminders?: boolean
          font_size?: string
          learning_reminders?: boolean
          reflection_reminders?: boolean
          trainee_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      learning_progress: {
        Row: {
          completion_pct: number
          expected_pct: number
          id: string
          last_activity_on: string
          module_name: string
          quiz_score: number | null
          trainee_id: string
          updated_at: string
        }
        Insert: {
          completion_pct?: number
          expected_pct?: number
          id?: string
          last_activity_on?: string
          module_name: string
          quiz_score?: number | null
          trainee_id: string
          updated_at?: string
        }
        Update: {
          completion_pct?: number
          expected_pct?: number
          id?: string
          last_activity_on?: string
          module_name?: string
          quiz_score?: number | null
          trainee_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_progress_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_reflections: {
        Row: {
          application: string
          confidence: string
          created_at: string
          day_number: number | null
          id: string
          lesson_name: string
          support_need: string | null
          trainee_id: string
        }
        Insert: {
          application: string
          confidence: string
          created_at?: string
          day_number?: number | null
          id?: string
          lesson_name: string
          support_need?: string | null
          trainee_id: string
        }
        Update: {
          application?: string
          confidence?: string
          created_at?: string
          day_number?: number | null
          id?: string
          lesson_name?: string
          support_need?: string | null
          trainee_id?: string
        }
        Relationships: []
      }
      mini_challenges: {
        Row: {
          acceptance_criteria: string | null
          active: boolean
          audience: string | null
          category: string
          completion_prompt: string | null
          day_number: number | null
          description: string
          destination: string | null
          display_order: number
          followup_prompt: string | null
          id: string
          incorrect_indicators: string | null
          minutes: number | null
          timing: string | null
          title: string
          workbook_id: string | null
          xp_reward: number
        }
        Insert: {
          acceptance_criteria?: string | null
          active?: boolean
          audience?: string | null
          category?: string
          completion_prompt?: string | null
          day_number?: number | null
          description: string
          destination?: string | null
          display_order?: number
          followup_prompt?: string | null
          id?: string
          incorrect_indicators?: string | null
          minutes?: number | null
          timing?: string | null
          title: string
          workbook_id?: string | null
          xp_reward?: number
        }
        Update: {
          acceptance_criteria?: string | null
          active?: boolean
          audience?: string | null
          category?: string
          completion_prompt?: string | null
          day_number?: number | null
          description?: string
          destination?: string | null
          display_order?: number
          followup_prompt?: string | null
          id?: string
          incorrect_indicators?: string | null
          minutes?: number | null
          timing?: string | null
          title?: string
          workbook_id?: string | null
          xp_reward?: number
        }
        Relationships: []
      }
      motivation_messages: {
        Row: {
          active: boolean
          category: string
          coach_message: string
          display_order: number
          energy_level: string
          id: string
          question: string
        }
        Insert: {
          active?: boolean
          category?: string
          coach_message: string
          display_order?: number
          energy_level: string
          id?: string
          question: string
        }
        Update: {
          active?: boolean
          category?: string
          coach_message?: string
          display_order?: number
          energy_level?: string
          id?: string
          question?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          read: boolean
          recipient_id: string | null
          recipient_role: string | null
          title: string
          trainee_id: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          recipient_id?: string | null
          recipient_role?: string | null
          title: string
          trainee_id?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          recipient_id?: string | null
          recipient_role?: string | null
          title?: string
          trainee_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      pause_reflections: {
        Row: {
          commitment_text: string | null
          created_at: string
          energy_level: string | null
          focus_text: string | null
          id: string
          prompt: string | null
          reflection_date: string
          skipped: boolean
          trainee_id: string
        }
        Insert: {
          commitment_text?: string | null
          created_at?: string
          energy_level?: string | null
          focus_text?: string | null
          id?: string
          prompt?: string | null
          reflection_date?: string
          skipped?: boolean
          trainee_id: string
        }
        Update: {
          commitment_text?: string | null
          created_at?: string
          energy_level?: string | null
          focus_text?: string | null
          id?: string
          prompt?: string | null
          reflection_date?: string
          skipped?: boolean
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pause_reflections_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Relationships: []
      }
      progression_levels: {
        Row: {
          created_at: string
          id: string
          level: number
          name: string
          updated_at: string
          xp_threshold: number
        }
        Insert: {
          created_at?: string
          id?: string
          level: number
          name: string
          updated_at?: string
          xp_threshold: number
        }
        Update: {
          created_at?: string
          id?: string
          level?: number
          name?: string
          updated_at?: string
          xp_threshold?: number
        }
        Relationships: []
      }
      project_submissions: {
        Row: {
          created_at: string
          due_date: string | null
          feedback: string | null
          id: string
          score: number | null
          status: string
          submitted_at: string | null
          title: string
          trainee_id: string
        }
        Insert: {
          created_at?: string
          due_date?: string | null
          feedback?: string | null
          id?: string
          score?: number | null
          status?: string
          submitted_at?: string | null
          title: string
          trainee_id: string
        }
        Update: {
          created_at?: string
          due_date?: string | null
          feedback?: string | null
          id?: string
          score?: number | null
          status?: string
          submitted_at?: string | null
          title?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_submissions_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          activity_question_id: string | null
          attempted_on: string
          correct_index: number
          created_at: string
          day_number: number | null
          id: string
          is_correct: boolean
          module_title: string
          question: string
          response_text: string | null
          selected_index: number
          trainee_id: string
          validation_reason: string | null
          validation_status: string
          workbook_id: string | null
          xp_awarded: number
        }
        Insert: {
          activity_question_id?: string | null
          attempted_on?: string
          correct_index: number
          created_at?: string
          day_number?: number | null
          id?: string
          is_correct: boolean
          module_title: string
          question: string
          response_text?: string | null
          selected_index: number
          trainee_id: string
          validation_reason?: string | null
          validation_status?: string
          workbook_id?: string | null
          xp_awarded?: number
        }
        Update: {
          activity_question_id?: string | null
          attempted_on?: string
          correct_index?: number
          created_at?: string
          day_number?: number | null
          id?: string
          is_correct?: boolean
          module_title?: string
          question?: string
          response_text?: string | null
          selected_index?: number
          trainee_id?: string
          validation_reason?: string | null
          validation_status?: string
          workbook_id?: string | null
          xp_awarded?: number
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_activity_question_id_fkey"
            columns: ["activity_question_id"]
            isOneToOne: false
            referencedRelation: "activity_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      rag_thresholds: {
        Row: {
          active: boolean
          amber_max: number
          created_at: string
          day_number: number | null
          id: string
          journey: string
          red_below: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          amber_max?: number
          created_at?: string
          day_number?: number | null
          id?: string
          journey?: string
          red_below?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          amber_max?: number
          created_at?: string
          day_number?: number | null
          id?: string
          journey?: string
          red_below?: number
          updated_at?: string
        }
        Relationships: []
      }
      ranking_entries: {
        Row: {
          active: boolean
          cohort_id: string
          journey: string
          trainee_id: string
          updated_at: string
          user_id: string
          username: string
          xp: number
        }
        Insert: {
          active?: boolean
          cohort_id: string
          journey: string
          trainee_id: string
          updated_at?: string
          user_id: string
          username: string
          xp?: number
        }
        Update: {
          active?: boolean
          cohort_id?: string
          journey?: string
          trainee_id?: string
          updated_at?: string
          user_id?: string
          username?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "ranking_entries_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ranking_entries_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: true
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      sprout_attendance_days: {
        Row: {
          attended: boolean
          created_at: string
          day: string
          email: string
          id: string
          login_status: string | null
          logout_status: string | null
          rest_day: boolean
          synced_at: string
          trainee_id: string
          updated_at: string
        }
        Insert: {
          attended?: boolean
          created_at?: string
          day: string
          email: string
          id?: string
          login_status?: string | null
          logout_status?: string | null
          rest_day?: boolean
          synced_at?: string
          trainee_id: string
          updated_at?: string
        }
        Update: {
          attended?: boolean
          created_at?: string
          day?: string
          email?: string
          id?: string
          login_status?: string | null
          logout_status?: string | null
          rest_day?: boolean
          synced_at?: string
          trainee_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprout_attendance_days_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_reviews: {
        Row: {
          concern: string | null
          created_at: string
          flag: string
          id: string
          prompt: string | null
          report_date: string
          response_text: string
          source: string
          source_id: string | null
          trainee_id: string
        }
        Insert: {
          concern?: string | null
          created_at?: string
          flag?: string
          id?: string
          prompt?: string | null
          report_date?: string
          response_text: string
          source: string
          source_id?: string | null
          trainee_id: string
        }
        Update: {
          concern?: string | null
          created_at?: string
          flag?: string
          id?: string
          prompt?: string | null
          report_date?: string
          response_text?: string
          source?: string
          source_id?: string | null
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_reviews_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      support_requests: {
        Row: {
          created_at: string
          id: string
          kind: string
          message: string
          status: string
          trainee_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          message: string
          status?: string
          trainee_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          message?: string
          status?: string
          trainee_id?: string
        }
        Relationships: []
      }
      trainees: {
        Row: {
          assignment_locked: boolean
          avatar_backdrop: number | null
          avatar_doer: string | null
          avatar_hair: string | null
          avatar_hair_color: string | null
          break_minutes: number
          cohort_id: string
          cohort_label: string | null
          cohort_source: string
          cohort_synced_at: string | null
          created_at: string
          email: string | null
          first_login_at: string | null
          founder_readiness: number
          full_name: string
          id: string
          in_masterlist: boolean
          journey: string
          journey_step: string | null
          last_seen_at: string | null
          learning_path: string
          ob_cohort_number: number | null
          onboarding_completed: boolean
          onboarding_track: string
          phone: string | null
          photo_url: string | null
          preferred_name: string | null
          project_status: string
          rematch_path: string | null
          risk_level: string
          risk_score: number
          shift_end: string
          shift_start: string
          streak_days: number
          training_start_date: string | null
          tutorial_seen: boolean
          user_id: string | null
          username: string | null
          whats_new_seen: string | null
          xp: number
        }
        Insert: {
          assignment_locked?: boolean
          avatar_backdrop?: number | null
          avatar_doer?: string | null
          avatar_hair?: string | null
          avatar_hair_color?: string | null
          break_minutes?: number
          cohort_id: string
          cohort_label?: string | null
          cohort_source?: string
          cohort_synced_at?: string | null
          created_at?: string
          email?: string | null
          first_login_at?: string | null
          founder_readiness?: number
          full_name: string
          id?: string
          in_masterlist?: boolean
          journey?: string
          journey_step?: string | null
          last_seen_at?: string | null
          learning_path?: string
          ob_cohort_number?: number | null
          onboarding_completed?: boolean
          onboarding_track?: string
          phone?: string | null
          photo_url?: string | null
          preferred_name?: string | null
          project_status?: string
          rematch_path?: string | null
          risk_level?: string
          risk_score?: number
          shift_end?: string
          shift_start?: string
          streak_days?: number
          training_start_date?: string | null
          tutorial_seen?: boolean
          user_id?: string | null
          username?: string | null
          whats_new_seen?: string | null
          xp?: number
        }
        Update: {
          assignment_locked?: boolean
          avatar_backdrop?: number | null
          avatar_doer?: string | null
          avatar_hair?: string | null
          avatar_hair_color?: string | null
          break_minutes?: number
          cohort_id?: string
          cohort_label?: string | null
          cohort_source?: string
          cohort_synced_at?: string | null
          created_at?: string
          email?: string | null
          first_login_at?: string | null
          founder_readiness?: number
          full_name?: string
          id?: string
          in_masterlist?: boolean
          journey?: string
          journey_step?: string | null
          last_seen_at?: string | null
          learning_path?: string
          ob_cohort_number?: number | null
          onboarding_completed?: boolean
          onboarding_track?: string
          phone?: string | null
          photo_url?: string | null
          preferred_name?: string | null
          project_status?: string
          rematch_path?: string | null
          risk_level?: string
          risk_score?: number
          shift_end?: string
          shift_start?: string
          streak_days?: number
          training_start_date?: string | null
          tutorial_seen?: boolean
          user_id?: string | null
          username?: string | null
          whats_new_seen?: string | null
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "trainees_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      via_identities: {
        Row: {
          submission_id: string
          trainee_id: string
        }
        Insert: {
          submission_id: string
          trainee_id: string
        }
        Update: {
          submission_id?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "via_identities_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "via_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "via_identities_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      via_learner_seen: {
        Row: {
          seen_at: string
          trainee_id: string
        }
        Insert: {
          seen_at?: string
          trainee_id: string
        }
        Update: {
          seen_at?: string
          trainee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "via_learner_seen_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: true
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      via_submissions: {
        Row: {
          about: string | null
          ack_due_at: string | null
          acknowledged_at: string | null
          category: string
          closed_at: string | null
          committee_decision: string | null
          contact_ok: string | null
          created_at: string
          details: string
          disposition: string | null
          disposition_reason: string | null
          due_at: string
          ews_flag_id: string | null
          id: string
          intent: string
          last_update_at: string | null
          next_step: string | null
          owner_id: string | null
          pathway: string
          queue_item_id: string | null
          recognition_consent: boolean
          reply: string | null
          status: string
          summary: string | null
          target_date: string | null
          triage_level: string
          via_code: string
          visibility: string
          xp_awarded_at: string | null
        }
        Insert: {
          about?: string | null
          ack_due_at?: string | null
          acknowledged_at?: string | null
          category: string
          closed_at?: string | null
          committee_decision?: string | null
          contact_ok?: string | null
          created_at?: string
          details: string
          disposition?: string | null
          disposition_reason?: string | null
          due_at: string
          ews_flag_id?: string | null
          id?: string
          intent: string
          last_update_at?: string | null
          next_step?: string | null
          owner_id?: string | null
          pathway: string
          queue_item_id?: string | null
          recognition_consent?: boolean
          reply?: string | null
          status?: string
          summary?: string | null
          target_date?: string | null
          triage_level: string
          via_code?: string
          visibility?: string
          xp_awarded_at?: string | null
        }
        Update: {
          about?: string | null
          ack_due_at?: string | null
          acknowledged_at?: string | null
          category?: string
          closed_at?: string | null
          committee_decision?: string | null
          contact_ok?: string | null
          created_at?: string
          details?: string
          disposition?: string | null
          disposition_reason?: string | null
          due_at?: string
          ews_flag_id?: string | null
          id?: string
          intent?: string
          last_update_at?: string | null
          next_step?: string | null
          owner_id?: string | null
          pathway?: string
          queue_item_id?: string | null
          recognition_consent?: boolean
          reply?: string | null
          status?: string
          summary?: string | null
          target_date?: string | null
          triage_level?: string
          via_code?: string
          visibility?: string
          xp_awarded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "via_submissions_ews_flag_id_fkey"
            columns: ["ews_flag_id"]
            isOneToOne: false
            referencedRelation: "ews_flags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "via_submissions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      workbook_activity_submissions: {
        Row: {
          activity_type: string
          completed_on: string
          created_at: string
          day_number: number | null
          id: string
          response_text: string
          trainee_id: string
          validation_reason: string | null
          validation_status: string
          workbook_id: string
          xp_awarded: number
        }
        Insert: {
          activity_type: string
          completed_on?: string
          created_at?: string
          day_number?: number | null
          id?: string
          response_text: string
          trainee_id: string
          validation_reason?: string | null
          validation_status: string
          workbook_id: string
          xp_awarded?: number
        }
        Update: {
          activity_type?: string
          completed_on?: string
          created_at?: string
          day_number?: number | null
          id?: string
          response_text?: string
          trainee_id?: string
          validation_reason?: string | null
          validation_status?: string
          workbook_id?: string
          xp_awarded?: number
        }
        Relationships: [
          {
            foreignKeyName: "workbook_activity_submissions_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_events: {
        Row: {
          action: string
          created_at: string
          id: string
          source_key: string | null
          trainee_id: string
          xp: number
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          source_key?: string | null
          trainee_id: string
          xp: number
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          source_key?: string | null
          trainee_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "xp_events_trainee_id_fkey"
            columns: ["trainee_id"]
            isOneToOne: false
            referencedRelation: "trainees"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      award_my_daily_app_open_xp: { Args: never; Returns: number }
      claim_my_trainee: { Args: never; Returns: string }
      get_leaderboard: {
        Args: never
        Returns: {
          cohort_id: string
          id: string
          journey: string
          ob_cohort_number: number
          photo_url: string
          streak_days: number
          username: string
          xp: number
        }[]
      }
      get_my_ranking: {
        Args: never
        Returns: {
          id: string
          percentile: number
          relative_position: number
          username: string
          xp: number
        }[]
      }
      increment_trainee_xp: {
        Args: { p_amount: number; p_trainee_id: string }
        Returns: number
      }
      is_staff: { Args: never; Returns: boolean }
      my_trainee_id: { Args: never; Returns: string }
      via_mark_seen: { Args: never; Returns: undefined }
      via_my_submissions: {
        Args: never
        Returns: {
          about: string | null
          category: string
          created_at: string
          details: string
          disposition: string | null
          disposition_reason: string | null
          id: string
          last_update_at: string | null
          pathway: string
          reply: string | null
          status: string
          via_code: string
          xp_awarded_at: string | null
        }[]
      }
      via_my_unseen_count: { Args: never; Returns: number }
      via_review: {
        Args: { p_id: string; p_patch: Json }
        Returns: {
          about: string | null
          ack_due_at: string | null
          acknowledged_at: string | null
          category: string
          closed_at: string | null
          committee_decision: string | null
          contact_ok: string | null
          created_at: string
          details: string
          disposition: string | null
          disposition_reason: string | null
          due_at: string
          ews_flag_id: string | null
          id: string
          intent: string
          last_update_at: string | null
          next_step: string | null
          owner_id: string | null
          pathway: string
          queue_item_id: string | null
          recognition_consent: boolean
          reply: string | null
          status: string
          summary: string | null
          target_date: string | null
          triage_level: string
          via_code: string
          visibility: string
          xp_awarded_at: string | null
        }
      }
      via_submit: {
        Args: {
          p_about: string | null
          p_category: string
          p_contact_ok: string | null
          p_details: string
          p_intent: string
          p_pathway: string
          p_recognition_consent: boolean
          p_visibility: string
        }
        Returns: {
          id: string
          via_code: string
        }[]
      }
    }
    Enums: {
      app_role:
        | "training_facilitator"
        | "lda"
        | "manager"
        | "administrator"
        | "learner"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: [
        "training_facilitator",
        "lda",
        "manager",
        "administrator",
        "learner",
      ],
    },
  },
} as const
