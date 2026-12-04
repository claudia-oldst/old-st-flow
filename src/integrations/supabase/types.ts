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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      active_timer_tickets: {
        Row: {
          position: number
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          position?: number
          ticket_id: string
          user_id: string
        }
        Update: {
          position?: number
          ticket_id?: string
          user_id?: string
        }
        Relationships: []
      }
      active_timers: {
        Row: {
          discipline: Database["public"]["Enums"]["log_discipline"]
          started_at: string
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          discipline: Database["public"]["Enums"]["log_discipline"]
          started_at?: string
          ticket_id: string
          user_id: string
        }
        Update: {
          discipline?: Database["public"]["Enums"]["log_discipline"]
          started_at?: string
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_timers_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_timers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      epic_discounts: {
        Row: {
          applied_at: string
          created_at: string
          created_by: string | null
          discipline: Database["public"]["Enums"]["assignee_slot"]
          epic_id: number
          hours: number
          id: string
          project_id: string
          reason: string
          ticket_ids: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          created_at?: string
          created_by?: string | null
          discipline: Database["public"]["Enums"]["assignee_slot"]
          epic_id: number
          hours: number
          id?: string
          project_id: string
          reason: string
          ticket_ids?: string[]
          updated_at?: string
        }
        Update: {
          applied_at?: string
          created_at?: string
          created_by?: string | null
          discipline?: Database["public"]["Enums"]["assignee_slot"]
          epic_id?: number
          hours?: number
          id?: string
          project_id?: string
          reason?: string
          ticket_ids?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      labels: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "labels_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      project_epic_summaries: {
        Row: {
          ai_draft: string | null
          created_at: string
          delta_hours: number
          epic_id: number
          id: string
          included: boolean
          pmba_text: string | null
          project_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_draft?: string | null
          created_at?: string
          delta_hours?: number
          epic_id: number
          id?: string
          included?: boolean
          pmba_text?: string | null
          project_id: string
          updated_at?: string
        }
        Update: {
          ai_draft?: string | null
          created_at?: string
          delta_hours?: number
          epic_id?: number
          id?: string
          included?: boolean
          pmba_text?: string | null
          project_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_epics: {
        Row: {
          created_at: string
          epic_name: string | null
          id: number
          order_index: number
          project_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          epic_name?: string | null
          id?: number
          order_index?: number
          project_id: string
        }
        Update: {
          created_at?: string
          epic_name?: string | null
          id?: number
          order_index?: number
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_epics_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_favorites: {
        Row: {
          created_at: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_favorites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          created_at: string
          project_id: string
          role: Database["public"]["Enums"]["project_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          role: Database["public"]["Enums"]["project_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          role?: Database["public"]["Enums"]["project_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      project_notification_prefs: {
        Row: {
          created_at: string
          project_id: string
          slack_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          slack_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          slack_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_notification_prefs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_notification_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          acronym: string
          archived_at: string | null
          cached_total_cost: number
          cached_total_hours: number
          client_name: string | null
          client_portal_hash: string | null
          client_portal_hash_sha: string | null
          client_portal_versions: string[] | null
          client_summary_draft: string | null
          client_summary_published: string | null
          client_summary_updated_at: string | null
          client_visibility_cutoff: string | null
          closed_date: string | null
          closed_reason: string | null
          closing_window_date: string | null
          created_at: string
          development_start_date: string | null
          github_owner: string | null
          github_repo: string | null
          github_repo_url: string | null
          handover_date: string | null
          id: string
          is_archived: boolean
          lifecycle_status: Database["public"]["Enums"]["project_lifecycle_status"]
          links: NonNullable<Json>
          name: string
          pause_date: string | null
          pause_reason: string | null
          rate_per_hour: number
          slack_channel_id: string | null
          start_date: string | null
          updated_at: string
          vault_checksum: string | null
          vault_row_counts: Json | null
          vault_storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          acronym: string
          archived_at?: string | null
          cached_total_cost?: number
          cached_total_hours?: number
          client_name?: string | null
          client_portal_hash?: string | null
          client_portal_hash_sha?: string | null
          client_portal_versions?: string[] | null
          client_summary_draft?: string | null
          client_summary_published?: string | null
          client_summary_updated_at?: string | null
          client_visibility_cutoff?: string | null
          closed_date?: string | null
          closed_reason?: string | null
          closing_window_date?: string | null
          created_at?: string
          development_start_date?: string | null
          github_owner?: string | null
          github_repo?: string | null
          github_repo_url?: string | null
          handover_date?: string | null
          id?: string
          is_archived?: boolean
          lifecycle_status?: Database["public"]["Enums"]["project_lifecycle_status"]
          links?: NonNullable<Json>
          name: string
          pause_date?: string | null
          pause_reason?: string | null
          rate_per_hour?: number
          slack_channel_id?: string | null
          start_date?: string | null
          updated_at?: string
          vault_checksum?: string | null
          vault_row_counts?: Json | null
          vault_storage_path?: string | null
        }
        Update: {
          acronym?: string
          archived_at?: string | null
          cached_total_cost?: number
          cached_total_hours?: number
          client_name?: string | null
          client_portal_hash?: string | null
          client_portal_hash_sha?: string | null
          client_portal_versions?: string[] | null
          client_summary_draft?: string | null
          client_summary_published?: string | null
          client_summary_updated_at?: string | null
          client_visibility_cutoff?: string | null
          closed_date?: string | null
          closed_reason?: string | null
          closing_window_date?: string | null
          created_at?: string
          development_start_date?: string | null
          github_owner?: string | null
          github_repo?: string | null
          github_repo_url?: string | null
          handover_date?: string | null
          id?: string
          is_archived?: boolean
          lifecycle_status?: Database["public"]["Enums"]["project_lifecycle_status"]
          links?: NonNullable<Json>
          name?: string
          pause_date?: string | null
          pause_reason?: string | null
          rate_per_hour?: number
          slack_channel_id?: string | null
          start_date?: string | null
          updated_at?: string
          vault_checksum?: string | null
          vault_row_counts?: Json | null
          vault_storage_path?: string | null
        }
        Relationships: []
      }
      sprint_capacities: {
        Row: {
          created_at: string
          discipline: Database["public"]["Enums"]["assignee_slot"]
          hours: number
          id: string
          sprint_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discipline: Database["public"]["Enums"]["assignee_slot"]
          hours?: number
          id?: string
          sprint_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          discipline?: Database["public"]["Enums"]["assignee_slot"]
          hours?: number
          id?: string
          sprint_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprint_capacities_sprint_id_fkey"
            columns: ["sprint_id"]
            isOneToOne: false
            referencedRelation: "sprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sprint_capacities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      sprint_tickets: {
        Row: {
          assigned_user_id: string | null
          created_at: string
          discipline: string
          id: string
          sprint_id: string
          ticket_id: string
          unplanned: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_user_id?: string | null
          created_at?: string
          discipline: string
          id?: string
          sprint_id: string
          ticket_id: string
          unplanned?: boolean
          updated_at?: string
        }
        Update: {
          assigned_user_id?: string | null
          created_at?: string
          discipline?: string
          id?: string
          sprint_id?: string
          ticket_id?: string
          unplanned?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprint_tickets_assigned_user_id_fkey"
            columns: ["assigned_user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sprint_tickets_sprint_id_fkey"
            columns: ["sprint_id"]
            isOneToOne: false
            referencedRelation: "sprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sprint_tickets_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      sprints: {
        Row: {
          created_at: string
          end_date: string
          id: string
          name: string | null
          project_id: string
          sprint_number: number
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          name?: string | null
          project_id: string
          sprint_number: number
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          name?: string | null
          project_id?: string
          sprint_number?: number
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprints_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      status_derivation_rules: {
        Row: {
          be_statuses: Database["public"]["Enums"]["discipline_status"][]
          created_at: string
          fe_statuses: Database["public"]["Enums"]["discipline_status"][]
          id: string
          operator: string
          position: number
          status_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          be_statuses?: Database["public"]["Enums"]["discipline_status"][]
          created_at?: string
          fe_statuses?: Database["public"]["Enums"]["discipline_status"][]
          id?: string
          operator: string
          position: number
          status_id: string
          updated_at?: string
        }
        Update: {
          be_statuses?: Database["public"]["Enums"]["discipline_status"][]
          created_at?: string
          fe_statuses?: Database["public"]["Enums"]["discipline_status"][]
          id?: string
          operator?: string
          position?: number
          status_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_derivation_rules_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "statuses"
            referencedColumns: ["id"]
          },
        ]
      }
      statuses: {
        Row: {
          category: Database["public"]["Enums"]["status_category"]
          color: string
          created_at: string
          id: string
          name: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["status_category"]
          color?: string
          created_at?: string
          id?: string
          name: string
          position: number
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["status_category"]
          color?: string
          created_at?: string
          id?: string
          name?: string
          position?: number
          updated_at?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          auth_user_id: string | null
          avatar_color: string
          avatar_url: string | null
          created_at: string
          email: string
          github_username: string | null
          id: string
          is_active: boolean
          name: string
          role: Database["public"]["Enums"]["project_role"]
          slack_user_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          avatar_color?: string
          avatar_url?: string | null
          created_at?: string
          email: string
          github_username?: string | null
          id?: string
          is_active?: boolean
          name: string
          role?: Database["public"]["Enums"]["project_role"]
          slack_user_id?: string | null
          updated_at?: string
        }
        Update: {
          auth_user_id?: string | null
          avatar_color?: string
          avatar_url?: string | null
          created_at?: string
          email?: string
          github_username?: string | null
          id?: string
          is_active?: boolean
          name?: string
          role?: Database["public"]["Enums"]["project_role"]
          slack_user_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ticket_activities: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          kind: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          kind: string
          ticket_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          kind?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_activities_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_activities_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_assignees: {
        Row: {
          created_at: string
          slot: Database["public"]["Enums"]["assignee_slot"]
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          slot: Database["public"]["Enums"]["assignee_slot"]
          ticket_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          slot?: Database["public"]["Enums"]["assignee_slot"]
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_assignees_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_assignees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_comments: {
        Row: {
          attachments: NonNullable<Json>
          body: string
          created_at: string
          edited_at: string | null
          id: string
          parent_id: string | null
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          parent_id?: string | null
          ticket_id: string
          user_id: string
        }
        Update: {
          attachments?: NonNullable<Json>
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          parent_id?: string | null
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "ticket_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_comments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_estimate_changes: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          delta: number | null
          discipline: Database["public"]["Enums"]["assignee_slot"]
          id: string
          new_hours: number
          notified_at: string | null
          previous_hours: number
          reason: string | null
          status: string
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          delta?: never
          discipline: Database["public"]["Enums"]["assignee_slot"]
          id?: string
          new_hours: number
          notified_at?: string | null
          previous_hours: number
          reason?: string | null
          status?: string
          ticket_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          delta?: never
          discipline?: Database["public"]["Enums"]["assignee_slot"]
          id?: string
          new_hours?: number
          notified_at?: string | null
          previous_hours?: number
          reason?: string | null
          status?: string
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_estimate_changes_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_estimate_changes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_labels: {
        Row: {
          created_at: string
          created_by: string | null
          label_id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          label_id: string
          ticket_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          label_id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_labels_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_labels_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "labels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_labels_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_mentions: {
        Row: {
          comment_id: string
          created_at: string
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          ticket_id: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_mentions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "ticket_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_mentions_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_mentions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          acceptance_criteria: string | null
          actual_backend_hours: number
          actual_frontend_hours: number
          actual_project_hours: number
          be_status: Database["public"]["Enums"]["discipline_status"] | null
          bug_sub_number: number | null
          cr_approval: string | null
          cr_decided_at: string | null
          cr_decided_by: string | null
          created_at: string
          current_be_estimate: number | null
          current_fe_estimate: number | null
          current_project_estimate: number | null
          epic_id: number | null
          external_ref: string | null
          external_source: string | null
          fe_status: Database["public"]["Enums"]["discipline_status"] | null
          formatted_id: string
          github_issue_node_id: string | null
          github_issue_number: number | null
          id: string
          original_be_estimate: number | null
          original_fe_estimate: number | null
          original_project_estimate: number | null
          parent_ticket_id: string | null
          planned_sprint_be_id: string | null
          planned_sprint_fe_id: string | null
          position: number
          project_id: string
          project_status_override: boolean
          status_id: string | null
          ticket_number: number
          ticket_type: Database["public"]["Enums"]["ticket_type"]
          title: string
          updated_at: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          acceptance_criteria?: string | null
          actual_backend_hours?: number
          actual_frontend_hours?: number
          actual_project_hours?: number
          be_status?: Database["public"]["Enums"]["discipline_status"] | null
          bug_sub_number?: number | null
          cr_approval?: string | null
          cr_decided_at?: string | null
          cr_decided_by?: string | null
          created_at?: string
          current_be_estimate?: number | null
          current_fe_estimate?: number | null
          current_project_estimate?: number | null
          epic_id?: number | null
          external_ref?: string | null
          external_source?: string | null
          fe_status?: Database["public"]["Enums"]["discipline_status"] | null
          formatted_id: string
          github_issue_node_id?: string | null
          github_issue_number?: number | null
          id?: string
          original_be_estimate?: number | null
          original_fe_estimate?: number | null
          original_project_estimate?: number | null
          parent_ticket_id?: string | null
          planned_sprint_be_id?: string | null
          planned_sprint_fe_id?: string | null
          position?: number
          project_id: string
          project_status_override?: boolean
          status_id?: string | null
          ticket_number: number
          ticket_type?: Database["public"]["Enums"]["ticket_type"]
          title: string
          updated_at?: string
          version?: string | null
        }
        Update: {
          acceptance_criteria?: string | null
          actual_backend_hours?: number
          actual_frontend_hours?: number
          actual_project_hours?: number
          be_status?: Database["public"]["Enums"]["discipline_status"] | null
          bug_sub_number?: number | null
          cr_approval?: string | null
          cr_decided_at?: string | null
          cr_decided_by?: string | null
          created_at?: string
          current_be_estimate?: number | null
          current_fe_estimate?: number | null
          current_project_estimate?: number | null
          epic_id?: number | null
          external_ref?: string | null
          external_source?: string | null
          fe_status?: Database["public"]["Enums"]["discipline_status"] | null
          formatted_id?: string
          github_issue_node_id?: string | null
          github_issue_number?: number | null
          id?: string
          original_be_estimate?: number | null
          original_fe_estimate?: number | null
          original_project_estimate?: number | null
          parent_ticket_id?: string | null
          planned_sprint_be_id?: string | null
          planned_sprint_fe_id?: string | null
          position?: number
          project_id?: string
          project_status_override?: boolean
          status_id?: string | null
          ticket_number?: number
          ticket_type?: Database["public"]["Enums"]["ticket_type"]
          title?: string
          updated_at?: string
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tickets_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "project_epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_parent_ticket_id_fkey"
            columns: ["parent_ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_planned_sprint_be_id_fkey"
            columns: ["planned_sprint_be_id"]
            isOneToOne: false
            referencedRelation: "sprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_planned_sprint_fe_id_fkey"
            columns: ["planned_sprint_fe_id"]
            isOneToOne: false
            referencedRelation: "sprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "statuses"
            referencedColumns: ["id"]
          },
        ]
      }
      time_logs: {
        Row: {
          created_at: string
          discipline: Database["public"]["Enums"]["log_discipline"]
          hours: number
          id: string
          logged_at: string
          logged_tz: string | null
          logged_tz_offset: number | null
          note: string | null
          source: Database["public"]["Enums"]["log_source"]
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discipline: Database["public"]["Enums"]["log_discipline"]
          hours: number
          id?: string
          logged_at?: string
          logged_tz?: string | null
          logged_tz_offset?: number | null
          note?: string | null
          source?: Database["public"]["Enums"]["log_source"]
          ticket_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          discipline?: Database["public"]["Enums"]["log_discipline"]
          hours?: number
          id?: string
          logged_at?: string
          logged_tz?: string | null
          logged_tz_offset?: number | null
          note?: string | null
          source?: Database["public"]["Enums"]["log_source"]
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_logs_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      client_approve_cr: {
        Args: { _hash: string; _ticket_id: string }
        Returns: boolean
      }
      convert_feedback_ticket: {
        Args: {
          _epic_id?: number
          _new_type: Database["public"]["Enums"]["ticket_type"]
          _parent_id?: string
          _ticket_id: string
        }
        Returns: string
      }
      current_can_access_ticket: {
        Args: { _ticket_id: string }
        Returns: boolean
      }
      current_is_pmba: { Args: Record<PropertyKey, never>; Returns: boolean }
      current_is_project_member: { Args: { _pid: string }; Returns: boolean }
      current_team_member_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      enqueue_github_sync: { Args: { _ticket_id: string }; Returns: undefined }
      enqueue_slack_notify: { Args: { _payload: Json }; Returns: undefined }
      first_status_in_category: {
        Args: { _cat: Database["public"]["Enums"]["status_category"] }
        Returns: string
      }
      get_client_portal: {
        Args: {
          _f_epics?: number[]
          _f_types?: string[]
          _f_versions?: string[]
          _hash: string
        }
        Returns: Json
      }
      get_client_portal_billing: {
        Args: {
          _f_epics?: number[]
          _f_types?: string[]
          _f_versions?: string[]
          _hash: string
        }
        Returns: Json
      }
      get_client_portal_change_requests: {
        Args: {
          _f_epics?: number[]
          _f_types?: string[]
          _f_versions?: string[]
          _hash: string
        }
        Returns: Json
      }
      get_client_portal_gantt: {
        Args: {
          _f_epics?: number[]
          _f_types?: string[]
          _f_versions?: string[]
          _hash: string
        }
        Returns: Json
      }
      get_label_usage: { Args: Record<PropertyKey, never>; Returns: Json }
      get_project_archive_payload: {
        Args: { _project_id: string }
        Returns: Json
      }
      get_project_portal_billing: {
        Args: {
          _cutoff: string
          _f_epics?: number[]
          _f_types?: string[]
          _f_versions?: string[]
          _project_id: string
          _versions?: string[]
        }
        Returns: Json
      }
      get_project_portal_preview: {
        Args: {
          _cutoff: string
          _f_epics?: number[]
          _f_types?: string[]
          _f_versions?: string[]
          _project_id: string
          _versions?: string[]
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_pmba: { Args: { _user_id: string }; Returns: boolean }
      list_project_tickets: {
        Args: {
          _filters?: Json
          _page?: number
          _page_size?: number
          _project_id: string
          _search?: string
          _sort_col?: string
          _sort_dir?: string
        }
        Returns: Json
      }
      notify_closing_window_due: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      notify_pending_estimate_revisions: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      portal_billing_payload: {
        Args: {
          _cutoff: string
          _f_epics?: number[]
          _f_types?: string[]
          _f_versions?: string[]
          _project_id: string
          _versions: string[]
        }
        Returns: Json
      }
      portal_discount_match: {
        Args: { _epic: number; _epics: number[]; _types: string[] }
        Returns: boolean
      }
      portal_filter_match: {
        Args: {
          _epic: number
          _epics: number[]
          _type: string
          _types: string[]
          _version: string
          _versions: string[]
        }
        Returns: boolean
      }
      purge_project_children: { Args: { _project_id: string }; Returns: Json }
      rehydrate_project: {
        Args: { _member_map?: Json; _payload: Json; _project_id: string }
        Returns: Json
      }
      reorder_project_epics: {
        Args: { _epic_ids: number[]; _project_id: string }
        Returns: undefined
      }
      rotate_client_portal_hash: {
        Args: { _project_id: string }
        Returns: string
      }
      sprint_bulk_assign: {
        Args: {
          _slot: Database["public"]["Enums"]["assignee_slot"]
          _sprint_id: string
          _ticket_ids: string[]
          _user_id: string
        }
        Returns: number
      }
    }
    Enums: {
      app_role: "PMBA" | "member"
      assignee_slot: "FE" | "BE" | "Project"
      discipline_status: "todo" | "in_progress" | "for_integration" | "done"
      log_discipline: "FE" | "BE" | "Project"
      log_source: "timer" | "manual"
      project_lifecycle_status:
        | "Pre-live"
        | "Confirmed"
        | "Definition"
        | "In Progress"
        | "Bug-Fixing"
        | "Monitor"
        | "Completed"
        | "On Hold"
        | "Closed Lost"
      project_role:
        | "Frontend"
        | "Backend"
        | "Fullstack"
        | "QA"
        | "PMBA"
        | "Design"
        | "Operations"
        | "Director"
      status_category: "backlog" | "active" | "dev done" | "done"
      ticket_type: "Standard" | "Bug" | "CR" | "Proj" | "Feedback"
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
      app_role: ["PMBA", "member"],
      assignee_slot: ["FE", "BE", "Project"],
      discipline_status: ["todo", "in_progress", "for_integration", "done"],
      log_discipline: ["FE", "BE", "Project"],
      log_source: ["timer", "manual"],
      project_lifecycle_status: [
        "Pre-live",
        "Confirmed",
        "Definition",
        "In Progress",
        "Bug-Fixing",
        "Monitor",
        "Completed",
        "On Hold",
        "Closed Lost",
      ],
      project_role: [
        "Frontend",
        "Backend",
        "Fullstack",
        "QA",
        "PMBA",
        "Design",
        "Operations",
        "Director",
      ],
      status_category: ["backlog", "active", "dev done", "done"],
      ticket_type: ["Standard", "Bug", "CR", "Proj", "Feedback"],
    },
  },
} as const
