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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      bookings: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          session_id: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          session_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      class_sessions: {
        Row: {
          course_id: string
          created_at: string
          id: string
          starts_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          starts_at: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      coupon_check_attempts: {
        Row: {
          attempted_at: string
          customer_id: string
          id: number
        }
        Insert: {
          attempted_at?: string
          customer_id: string
          id?: number
        }
        Update: {
          attempted_at?: string
          customer_id?: string
          id?: number
        }
        Relationships: [
          {
            foreignKeyName: "coupon_check_attempts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_check_attempts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          active: boolean
          code: string
          created_at: string
          discount_amount: number
          discount_scope: string
          discount_type: string
          expires_at: string | null
          id: string
          max_redemptions: number
          redemption_count: number
        }
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          discount_amount: number
          discount_scope: string
          discount_type: string
          expires_at?: string | null
          id?: string
          max_redemptions: number
          redemption_count?: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          discount_amount?: number
          discount_scope?: string
          discount_type?: string
          expires_at?: string | null
          id?: string
          max_redemptions?: number
          redemption_count?: number
        }
        Relationships: []
      }
      billing_cycles: {
        Row: {
          created_at: string
          created_by: string | null
          ends_on: string
          id: string
          starts_on: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          ends_on: string
          id?: string
          starts_on: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          ends_on?: string
          id?: string
          starts_on?: string
        }
        Relationships: []
      }
      cash_cycle_entries: {
        Row: {
          amount_due: number
          created_at: string
          customer_id: string
          cycle_id: string
          id: string
          note: string | null
          subscription_id: string
        }
        Insert: {
          amount_due: number
          created_at?: string
          customer_id: string
          cycle_id: string
          id?: string
          note?: string | null
          subscription_id: string
        }
        Update: {
          amount_due?: number
          created_at?: string
          customer_id?: string
          cycle_id?: string
          id?: string
          note?: string | null
          subscription_id?: string
        }
        Relationships: []
      }
      cash_cycles: {
        Row: {
          closed_at: string
          closed_by: string | null
          ends_on: string
          id: string
          starts_on: string
        }
        Insert: {
          closed_at?: string
          closed_by?: string | null
          ends_on: string
          id?: string
          starts_on: string
        }
        Update: {
          closed_at?: string
          closed_by?: string | null
          ends_on?: string
          id?: string
          starts_on?: string
        }
        Relationships: []
      }
      cash_entries: {
        Row: {
          amount_due: number
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          note: string | null
          subscription_id: string
        }
        Insert: {
          amount_due: number
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          note?: string | null
          subscription_id: string
        }
        Update: {
          amount_due?: number
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          note?: string | null
          subscription_id?: string
        }
        Relationships: []
      }
      cash_payments: {
        Row: {
          amount: number
          collected_by: string | null
          created_at: string
          customer_id: string
          entry_id: string | null
          id: string
          paid_on: string
          subscription_id: string
        }
        Insert: {
          amount: number
          collected_by?: string | null
          created_at?: string
          customer_id: string
          entry_id?: string | null
          id?: string
          paid_on?: string
          subscription_id: string
        }
        Update: {
          amount?: number
          collected_by?: string | null
          created_at?: string
          customer_id?: string
          entry_id?: string | null
          id?: string
          paid_on?: string
          subscription_id?: string
        }
        Relationships: []
      }
      course_attendance: {
        Row: {
          course_id: string
          created_at: string
          customer_id: string
          marked_by: string | null
          occurrence_date: string
          status: string
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          customer_id: string
          marked_by?: string | null
          occurrence_date: string
          status: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          customer_id?: string
          marked_by?: string | null
          occurrence_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_attendance_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_attendance_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_attendance_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      course_bookings: {
        Row: {
          chosen_date: string
          coupon_id: string | null
          course_id: string
          created_at: string
          customer_id: string
          dance_role: string | null
          desired_plan: string | null
          guest_slot_id: string | null
          id: string
          note: string | null
          price: number | null
          status: string
          subscription_id: string | null
          terms_accepted_at: string | null
          terms_version: string | null
          type: string
          wants_student_price: boolean | null
        }
        Insert: {
          chosen_date: string
          coupon_id?: string | null
          course_id: string
          created_at?: string
          customer_id: string
          dance_role?: string | null
          desired_plan?: string | null
          guest_slot_id?: string | null
          id?: string
          note?: string | null
          price?: number | null
          status?: string
          subscription_id?: string | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          type: string
          wants_student_price?: boolean | null
        }
        Update: {
          chosen_date?: string
          coupon_id?: string | null
          course_id?: string
          created_at?: string
          customer_id?: string
          dance_role?: string | null
          desired_plan?: string | null
          guest_slot_id?: string | null
          id?: string
          note?: string | null
          price?: number | null
          status?: string
          subscription_id?: string | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          type?: string
          wants_student_price?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "course_bookings_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_bookings_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_bookings_guest_slot_id_fkey"
            columns: ["guest_slot_id"]
            isOneToOne: false
            referencedRelation: "guest_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_bookings_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_costs: {
        Row: {
          course_id: string | null
          course_name: string | null
          created_at: string
          created_by: string | null
          fee: number
          id: string
          rent: number
          valid_from: string
          valid_to: string | null
        }
        Insert: {
          course_id: string
          course_name?: string | null
          created_at?: string
          created_by?: string | null
          fee?: number
          id?: string
          rent?: number
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          course_id?: string | null
          course_name?: string | null
          created_at?: string
          created_by?: string | null
          fee?: number
          id?: string
          rent?: number
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      course_entry_dates: {
        Row: {
          course_id: string
          created_at: string
          entry_date: string
          id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          entry_date: string
          id?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          entry_date?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_entry_dates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_memberships: {
        Row: {
          course_id: string
          created_at: string
          customer_id: string
          dance_role: string | null
          ended_on: string | null
          id: string
          started_on: string
          subscription_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          customer_id: string
          dance_role?: string | null
          ended_on?: string | null
          id?: string
          started_on?: string
          subscription_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          customer_id?: string
          dance_role?: string | null
          ended_on?: string | null
          id?: string
          started_on?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_memberships_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_memberships_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_memberships_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_memberships_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_schedule: {
        Row: {
          course_id: string
          created_at: string
          end_time: string
          id: string
          start_time: string
          weekday: number
        }
        Insert: {
          course_id: string
          created_at?: string
          end_time: string
          id?: string
          start_time: string
          weekday: number
        }
        Update: {
          course_id?: string
          created_at?: string
          end_time?: string
          id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "course_schedule_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_schedule_pauses: {
        Row: {
          created_at: string
          id: string
          notified_at: string | null
          pause_date: string
          schedule_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          notified_at?: string | null
          pause_date: string
          schedule_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notified_at?: string | null
          pause_date?: string
          schedule_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_schedule_pauses_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "course_schedule"
            referencedColumns: ["id"]
          },
        ]
      }
      course_session_notes: {
        Row: {
          course_id: string
          note: string
          occurrence_date: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          course_id: string
          note: string
          occurrence_date: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          course_id?: string
          note?: string
          occurrence_date?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_session_notes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_session_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_session_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      course_teachers: {
        Row: {
          course_id: string
          created_at: string
          teacher_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          teacher_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_teachers_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_teachers_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_teachers_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          created_at: string
          dance_style_id: string | null
          description: string | null
          id: string
          level: string | null
          max_participants: number | null
          max_role_difference: number | null
          name: string
          pending_announced_at: string | null
          pending_effective_date: string | null
          pending_level: string | null
          pending_name: string | null
          pending_runs_until: string | null
          prerequisite_note: string | null
          price: number | null
          role_query_enabled: boolean
          room_id: string
          runs_from: string | null
          runs_until: string | null
          video_set_id: string | null
        }
        Insert: {
          created_at?: string
          dance_style_id?: string | null
          description?: string | null
          id?: string
          level?: string | null
          max_participants?: number | null
          max_role_difference?: number | null
          name: string
          pending_announced_at?: string | null
          pending_effective_date?: string | null
          pending_level?: string | null
          pending_name?: string | null
          pending_runs_until?: string | null
          prerequisite_note?: string | null
          price?: number | null
          role_query_enabled?: boolean
          room_id: string
          runs_from?: string | null
          runs_until?: string | null
          video_set_id?: string | null
        }
        Update: {
          created_at?: string
          dance_style_id?: string | null
          description?: string | null
          id?: string
          level?: string | null
          max_participants?: number | null
          max_role_difference?: number | null
          name?: string
          pending_announced_at?: string | null
          pending_effective_date?: string | null
          pending_level?: string | null
          pending_name?: string | null
          pending_runs_until?: string | null
          prerequisite_note?: string | null
          price?: number | null
          role_query_enabled?: boolean
          room_id?: string
          runs_from?: string | null
          runs_until?: string | null
          video_set_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_dance_style_id_fkey"
            columns: ["dance_style_id"]
            isOneToOne: false
            referencedRelation: "dance_styles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_video_set_id_fkey"
            columns: ["video_set_id"]
            isOneToOne: false
            referencedRelation: "video_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_credits: {
        Row: {
          amount: number
          collection_item_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          origin: string
          reason: string | null
        }
        Insert: {
          amount: number
          collection_item_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          origin: string
          reason?: string | null
        }
        Update: {
          amount?: number
          collection_item_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          origin?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_credits_collection_item_id_fkey"
            columns: ["collection_item_id"]
            isOneToOne: false
            referencedRelation: "sepa_collection_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_credits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_credits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_credits_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_credits_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      dance_styles: {
        Row: {
          created_at: string
          id: string
          name: string
          pass_price: number | null
          pass_student_price: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          pass_price?: number | null
          pass_student_price?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          pass_price?: number | null
          pass_student_price?: number | null
        }
        Relationships: []
      }
      dropin_pricing: {
        Row: {
          course_price: number | null
          course_student_price: number | null
          flatrate_price: number | null
          flatrate_student_price: number | null
          id: string
          normal_price: number
          referral_reward_referee: number
          referral_reward_referrer: number
          student_price: number
          updated_at: string
        }
        Insert: {
          course_price?: number | null
          course_student_price?: number | null
          flatrate_price?: number | null
          flatrate_student_price?: number | null
          id?: string
          normal_price: number
          referral_reward_referee?: number
          referral_reward_referrer?: number
          student_price: number
          updated_at?: string
        }
        Update: {
          course_price?: number | null
          course_student_price?: number | null
          flatrate_price?: number | null
          flatrate_student_price?: number | null
          id?: string
          normal_price?: number
          referral_reward_referee?: number
          referral_reward_referrer?: number
          student_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      event_checkins: {
        Row: {
          checked_in_at: string
          checked_in_by: string | null
          guest_id: string | null
          id: string
          ticket_id: string | null
          unit_id: string | null
        }
        Insert: {
          checked_in_at?: string
          checked_in_by?: string | null
          guest_id?: string | null
          id?: string
          ticket_id?: string | null
          unit_id?: string | null
        }
        Update: {
          checked_in_at?: string
          checked_in_by?: string | null
          guest_id?: string | null
          id?: string
          ticket_id?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_checkins_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "event_guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkins_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkins_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "event_units"
            referencedColumns: ["id"]
          },
        ]
      }
      event_guest_units: {
        Row: {
          guest_id: string
          unit_id: string
        }
        Insert: {
          guest_id: string
          unit_id: string
        }
        Update: {
          guest_id?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_guest_units_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "event_guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_guest_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "event_units"
            referencedColumns: ["id"]
          },
        ]
      }
      event_guests: {
        Row: {
          created_at: string
          created_by: string | null
          dance_role: string | null
          event_id: string
          id: string
          name: string
          note: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          dance_role?: string | null
          event_id: string
          id?: string
          name: string
          note?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dance_role?: string | null
          event_id?: string
          id?: string
          name?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_guests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_images: {
        Row: {
          alt_text: string | null
          created_at: string
          event_id: string | null
          focus_percent: number
          height: number
          id: string
          position: number
          role: string
          series_id: string | null
          storage_path: string
          width: number
        }
        Insert: {
          alt_text?: string | null
          created_at?: string
          event_id?: string | null
          focus_percent?: number
          height: number
          id?: string
          position?: number
          role?: string
          series_id?: string | null
          storage_path: string
          width: number
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          event_id?: string | null
          focus_percent?: number
          height?: number
          id?: string
          position?: number
          role?: string
          series_id?: string | null
          storage_path?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_images_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_images_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "event_series"
            referencedColumns: ["id"]
          },
        ]
      }
      event_previous_slugs: {
        Row: {
          created_at: string
          event_id: string
          id: string
          slug: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          slug: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_previous_slugs_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_series: {
        Row: {
          capacity: number | null
          created_at: string
          description: string | null
          end_time: string | null
          ends_on: string | null
          event_type_id: string
          id: string
          location: string | null
          name: string
          pause_in_holidays: boolean
          price_normal: number | null
          price_student: number | null
          sales_mode: string
          slug: string
          start_time: string
          starts_on: string
          status: string
          weekday: number
        }
        Insert: {
          capacity?: number | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          ends_on?: string | null
          event_type_id: string
          id?: string
          location?: string | null
          name: string
          pause_in_holidays?: boolean
          price_normal?: number | null
          price_student?: number | null
          sales_mode?: string
          slug: string
          start_time: string
          starts_on: string
          status?: string
          weekday: number
        }
        Update: {
          capacity?: number | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          ends_on?: string | null
          event_type_id?: string
          id?: string
          location?: string | null
          name?: string
          pause_in_holidays?: boolean
          price_normal?: number | null
          price_student?: number | null
          sales_mode?: string
          slug?: string
          start_time?: string
          starts_on?: string
          status?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_series_event_type_id_fkey"
            columns: ["event_type_id"]
            isOneToOne: false
            referencedRelation: "event_types"
            referencedColumns: ["id"]
          },
        ]
      }
      event_ticket_type_units: {
        Row: {
          ticket_type_id: string
          unit_id: string
        }
        Insert: {
          ticket_type_id: string
          unit_id: string
        }
        Update: {
          ticket_type_id?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_ticket_type_units_ticket_type_id_fkey"
            columns: ["ticket_type_id"]
            isOneToOne: false
            referencedRelation: "event_ticket_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_ticket_type_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "event_units"
            referencedColumns: ["id"]
          },
        ]
      }
      event_ticket_types: {
        Row: {
          created_at: string
          event_id: string
          id: string
          name: string
          on_sale: boolean
          position: number
          price_normal: number
          price_student: number
          quota: number | null
          scope: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          name: string
          on_sale?: boolean
          position?: number
          price_normal: number
          price_student: number
          quota?: number | null
          scope?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          name?: string
          on_sale?: boolean
          position?: number
          price_normal?: number
          price_student?: number
          quota?: number | null
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_ticket_types_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_types: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      event_units: {
        Row: {
          capacity: number | null
          created_at: string
          ends_at: string | null
          event_id: string
          id: string
          starts_at: string
          title: string
        }
        Insert: {
          capacity?: number | null
          created_at?: string
          ends_at?: string | null
          event_id: string
          id?: string
          starts_at: string
          title: string
        }
        Update: {
          capacity?: number | null
          created_at?: string
          ends_at?: string | null
          event_id?: string
          id?: string
          starts_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_units_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_videos: {
        Row: {
          created_at: string
          event_id: string | null
          id: string
          position: number
          series_id: string | null
          title: string | null
          youtube_id: string
        }
        Insert: {
          created_at?: string
          event_id?: string | null
          id?: string
          position?: number
          series_id?: string | null
          title?: string | null
          youtube_id: string
        }
        Update: {
          created_at?: string
          event_id?: string | null
          id?: string
          position?: number
          series_id?: string | null
          title?: string | null
          youtube_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_videos_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_videos_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "event_series"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          cancellation_lead_days: number
          capacity: number | null
          created_at: string
          description: string | null
          ends_at: string | null
          event_type_id: string
          id: string
          location: string | null
          max_role_difference: number | null
          moved_at: string | null
          name: string
          occurrence_date: string | null
          overridden: boolean
          payment_methods: string
          price_normal: number | null
          price_student: number | null
          role_query_enabled: boolean
          sales_mode: string
          series_id: string | null
          slug: string
          starts_at: string
          status: string
        }
        Insert: {
          cancellation_lead_days?: number
          capacity?: number | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_type_id: string
          id?: string
          location?: string | null
          max_role_difference?: number | null
          moved_at?: string | null
          name: string
          occurrence_date?: string | null
          overridden?: boolean
          payment_methods?: string
          price_normal?: number | null
          price_student?: number | null
          role_query_enabled?: boolean
          sales_mode?: string
          series_id?: string | null
          slug: string
          starts_at: string
          status?: string
        }
        Update: {
          cancellation_lead_days?: number
          capacity?: number | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_type_id?: string
          id?: string
          location?: string | null
          max_role_difference?: number | null
          moved_at?: string | null
          name?: string
          occurrence_date?: string | null
          overridden?: boolean
          payment_methods?: string
          price_normal?: number | null
          price_student?: number | null
          role_query_enabled?: boolean
          sales_mode?: string
          series_id?: string | null
          slug?: string
          starts_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_event_type_id_fkey"
            columns: ["event_type_id"]
            isOneToOne: false
            referencedRelation: "event_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "event_series"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_categories: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          role: string | null
          sort_order: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          role?: string | null
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          role?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          created_by: string | null
          due_day: number | null
          due_on: string | null
          id: string
          kind: string
          note: string | null
          valid_from: string | null
          valid_to: string | null
        }
        Insert: {
          amount: number
          category_id: string
          created_at?: string
          created_by?: string | null
          due_day?: number | null
          due_on?: string | null
          id?: string
          kind: string
          note?: string | null
          valid_from?: string | null
          valid_to?: string | null
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          created_by?: string | null
          due_day?: number | null
          due_on?: string | null
          id?: string
          kind?: string
          note?: string | null
          valid_from?: string | null
          valid_to?: string | null
        }
        Relationships: []
      }
      guest_dancers: {
        Row: {
          customer_id: string
          dance_role: string
          excluded_at: string | null
          excluded_by: string | null
          joined_at: string
          level: string
        }
        Insert: {
          customer_id: string
          dance_role: string
          excluded_at?: string | null
          excluded_by?: string | null
          joined_at?: string
          level: string
        }
        Update: {
          customer_id?: string
          dance_role?: string
          excluded_at?: string | null
          excluded_by?: string | null
          joined_at?: string
          level?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_dancers_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_dancers_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: true
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_slots: {
        Row: {
          course_id: string
          created_at: string
          created_by: string | null
          dance_role: string
          id: string
          min_level: string | null
          occurrence_date: string
          seats: number
          withdrawn_at: string | null
          withdrawn_by: string | null
        }
        Insert: {
          course_id: string
          created_at?: string
          created_by?: string | null
          dance_role: string
          id?: string
          min_level?: string | null
          occurrence_date: string
          seats: number
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string
          created_by?: string | null
          dance_role?: string
          id?: string
          min_level?: string | null
          occurrence_date?: string
          seats?: number
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guest_slots_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_number_counters: {
        Row: {
          last_number: number
          year: number
        }
        Insert: {
          last_number?: number
          year: number
        }
        Update: {
          last_number?: number
          year?: number
        }
        Relationships: []
      }
      invoice_settings: {
        Row: {
          address: string
          bounce_fee_default: number
          company_name: string
          id: string
          uid_number: string
          updated_at: string
          vat_rate: number
        }
        Insert: {
          address?: string
          bounce_fee_default?: number
          company_name?: string
          id?: string
          uid_number?: string
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          address?: string
          bounce_fee_default?: number
          company_name?: string
          id?: string
          uid_number?: string
          updated_at?: string
          vat_rate?: number
        }
        Relationships: []
      }
      invoices: {
        Row: {
          bounce_fee: number
          bounced_at: string | null
          cancels_invoice_id: string | null
          collection_item_id: string | null
          created_at: string
          customer_id: string
          description: string
          document_type: string
          gross_amount: number
          id: string
          invoice_date: string
          invoice_number: string
          reason: string | null
          refunded_externally: boolean
          reminded_at: string | null
          settled_at: string | null
          settled_kind: string | null
          vat_rate: number
        }
        Insert: {
          bounce_fee?: number
          bounced_at?: string | null
          cancels_invoice_id?: string | null
          collection_item_id?: string | null
          created_at?: string
          customer_id: string
          description: string
          document_type?: string
          gross_amount: number
          id?: string
          invoice_date: string
          invoice_number: string
          reason?: string | null
          refunded_externally?: boolean
          reminded_at?: string | null
          settled_at?: string | null
          settled_kind?: string | null
          vat_rate: number
        }
        Update: {
          bounce_fee?: number
          bounced_at?: string | null
          cancels_invoice_id?: string | null
          collection_item_id?: string | null
          created_at?: string
          customer_id?: string
          description?: string
          document_type?: string
          gross_amount?: number
          id?: string
          invoice_date?: string
          invoice_number?: string
          reason?: string | null
          refunded_externally?: boolean
          reminded_at?: string | null
          settled_at?: string | null
          settled_kind?: string | null
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_cancels_invoice_id_fkey"
            columns: ["cancels_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_collection_item_id_fkey"
            columns: ["collection_item_id"]
            isOneToOne: false
            referencedRelation: "sepa_collection_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          address: string | null
          created_at: string
          description: string | null
          description_en: string | null
          id: string
          name: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          description?: string | null
          description_en?: string | null
          id?: string
          name: string
        }
        Update: {
          address?: string | null
          created_at?: string
          description?: string | null
          description_en?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      newsletter_sends: {
        Row: {
          body: string
          course_id: string | null
          id: string
          recipient_count: number
          recipient_group: string
          sent_at: string
          sent_by: string
          subject: string
        }
        Insert: {
          body: string
          course_id?: string | null
          id?: string
          recipient_count: number
          recipient_group: string
          sent_at?: string
          sent_by: string
          subject: string
        }
        Update: {
          body?: string
          course_id?: string | null
          id?: string
          recipient_count?: number
          recipient_group?: string
          sent_at?: string
          sent_by?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_sends_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          channel: string
          customer_id: string
          enabled: boolean
          event_group: string
          updated_at: string
        }
        Insert: {
          channel: string
          customer_id: string
          enabled?: boolean
          event_group: string
          updated_at?: string
        }
        Update: {
          channel?: string
          customer_id?: string
          enabled?: boolean
          event_group?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_queue: {
        Row: {
          created_at: string
          customer_id: string
          dedupe_key: string | null
          email_status: string | null
          error_detail: string | null
          event_type: string
          id: string
          payload: Json
          processed_at: string | null
          push_status: string | null
          status: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          dedupe_key?: string | null
          email_status?: string | null
          error_detail?: string | null
          event_type: string
          id?: string
          payload?: Json
          processed_at?: string | null
          push_status?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          dedupe_key?: string | null
          email_status?: string | null
          error_detail?: string | null
          event_type?: string
          id?: string
          payload?: Json
          processed_at?: string | null
          push_status?: string | null
          status?: string
        }
        Relationships: []
      }
      notification_template_overrides: {
        Row: {
          email_body: string
          email_subject: string
          language: string
          push_body: string
          push_title: string
          template_key: string
          updated_at: string
        }
        Insert: {
          email_body: string
          email_subject: string
          language?: string
          push_body: string
          push_title: string
          template_key: string
          updated_at?: string
        }
        Update: {
          email_body?: string
          email_subject?: string
          language?: string
          push_body?: string
          push_title?: string
          template_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          birthdate: string | null
          created_at: string
          full_name: string | null
          first_name: string | null
          last_name: string | null
          gender: string | null
          id: string
          language: string | null
          phone: string | null
          referral_code: string | null
          referral_rewarded_at: string | null
          referral_source: string | null
          referred_by: string | null
          role: string
        }
        Insert: {
          birthdate?: string | null
          created_at?: string
          full_name?: string | null
          first_name?: string | null
          last_name?: string | null
          gender?: string | null
          id: string
          language?: string | null
          phone?: string | null
          referral_code?: string | null
          referral_rewarded_at?: string | null
          referral_source?: string | null
          referred_by?: string | null
          role?: string
        }
        Update: {
          birthdate?: string | null
          created_at?: string
          full_name?: string | null
          first_name?: string | null
          last_name?: string | null
          gender?: string | null
          id?: string
          language?: string | null
          phone?: string | null
          referral_code?: string | null
          referral_rewarded_at?: string | null
          referral_source?: string | null
          referred_by?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth_key: string
          created_at: string
          customer_id: string
          endpoint: string
          id: string
          p256dh: string
        }
        Insert: {
          auth_key: string
          created_at?: string
          customer_id: string
          endpoint: string
          id?: string
          p256dh: string
        }
        Update: {
          auth_key?: string
          created_at?: string
          customer_id?: string
          endpoint?: string
          id?: string
          p256dh?: string
        }
        Relationships: []
      }
      rooms: {
        Row: {
          created_at: string
          id: string
          location_id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          location_id: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      sepa_collection_items: {
        Row: {
          account_holder_name: string
          amount: number
          bounced_at: string | null
          created_at: string
          customer_id: string
          event_ticket_id: string | null
          iban: string
          id: string
          mandate_reference: string
          run_id: string
          subscription_id: string | null
        }
        Insert: {
          account_holder_name: string
          amount: number
          bounced_at?: string | null
          created_at?: string
          customer_id: string
          event_ticket_id?: string | null
          iban: string
          id?: string
          mandate_reference: string
          run_id: string
          subscription_id?: string | null
        }
        Update: {
          account_holder_name?: string
          amount?: number
          bounced_at?: string | null
          created_at?: string
          customer_id?: string
          event_ticket_id?: string | null
          iban?: string
          id?: string
          mandate_reference?: string
          run_id?: string
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sepa_collection_items_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepa_collection_items_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepa_collection_items_event_ticket_id_fkey"
            columns: ["event_ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepa_collection_items_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "sepa_collection_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepa_collection_items_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      sepa_collection_runs: {
        Row: {
          created_at: string
          created_by: string | null
          cycle_id: string | null
          due_date: string
          id: string
          released_at: string | null
          released_by: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          cycle_id?: string | null
          due_date: string
          id?: string
          released_at?: string | null
          released_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          cycle_id?: string | null
          due_date?: string
          id?: string
          released_at?: string | null
          released_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sepa_collection_runs_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "billing_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepa_collection_runs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepa_collection_runs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      sepa_mandates: {
        Row: {
          account_holder_name: string
          consent_ip: string | null
          consent_user_agent: string | null
          consented_at: string
          created_at: string
          customer_id: string
          iban: string
          id: string
          mandate_reference: string
          profile_name_at_consent: string | null
          revoked_at: string | null
        }
        Insert: {
          account_holder_name: string
          consent_ip?: string | null
          consent_user_agent?: string | null
          consented_at?: string
          created_at?: string
          customer_id: string
          iban: string
          id?: string
          mandate_reference: string
          profile_name_at_consent?: string | null
          revoked_at?: string | null
        }
        Update: {
          account_holder_name?: string
          consent_ip?: string | null
          consent_user_agent?: string | null
          consented_at?: string
          created_at?: string
          customer_id?: string
          iban?: string
          id?: string
          mandate_reference?: string
          profile_name_at_consent?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sepa_mandates_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepa_mandates_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      show_group_dancers: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          joined_on: string | null
          left_on: string | null
          name: string
          note: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          joined_on?: string | null
          left_on?: string | null
          name: string
          note?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          joined_on?: string | null
          left_on?: string | null
          name?: string
          note?: string | null
        }
        Relationships: []
      }
      show_group_payments: {
        Row: {
          cycle_id: string
          dancer_id: string
          id: string
          marked_at: string
          amount: number | null
          marked_by: string | null
        }
        Insert: {
          cycle_id: string
          dancer_id: string
          id?: string
          marked_at?: string
          amount?: number | null
          marked_by?: string | null
        }
        Update: {
          cycle_id?: string
          dancer_id?: string
          id?: string
          marked_at?: string
          amount?: number | null
          marked_by?: string | null
        }
        Relationships: []
      }
      show_group_settings: {
        Row: {
          fee: number | null
          only_row: boolean
          updated_at: string
        }
        Insert: {
          fee?: number | null
          only_row?: boolean
          updated_at?: string
        }
        Update: {
          fee?: number | null
          only_row?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      studio_holidays: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          name: string
          starts_on: string
        }
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          name: string
          starts_on: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          name?: string
          starts_on?: string
        }
        Relationships: []
      }
      subscription_surcharges: {
        Row: {
          amount: number
          collection_item_id: string | null
          created_at: string
          customer_id: string
          id: string
          reason: string
          subscription_id: string
        }
        Insert: {
          amount: number
          collection_item_id?: string | null
          created_at?: string
          customer_id: string
          id?: string
          reason: string
          subscription_id: string
        }
        Update: {
          amount?: number
          collection_item_id?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          reason?: string
          subscription_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancelled_at: string | null
          cancellation_note: string | null
          cancellation_reason: string | null
          course_id: string | null
          created_at: string
          customer_id: string
          cycle_anchor_date: string
          dance_style_id: string | null
          id: string
          intro_price: number | null
          intro_regular_price: number | null
          name: string | null
          pending_effective_date: string | null
          pending_price: number | null
          pending_price_date: string | null
          pending_price_old: number | null
          pending_status: string | null
          price: number | null
          price_notice_sent_at: string | null
          status: string
          student_price: boolean
          upgrade_requested_at: string | null
        }
        Insert: {
          cancelled_at?: string | null
          cancellation_note?: string | null
          cancellation_reason?: string | null
          course_id?: string | null
          created_at?: string
          customer_id: string
          cycle_anchor_date?: string
          dance_style_id?: string | null
          id?: string
          intro_price?: number | null
          intro_regular_price?: number | null
          name?: string | null
          pending_effective_date?: string | null
          pending_price?: number | null
          pending_price_date?: string | null
          pending_price_old?: number | null
          pending_status?: string | null
          price?: number | null
          price_notice_sent_at?: string | null
          status?: string
          student_price?: boolean
          upgrade_requested_at?: string | null
        }
        Update: {
          cancelled_at?: string | null
          cancellation_note?: string | null
          cancellation_reason?: string | null
          course_id?: string | null
          created_at?: string
          customer_id?: string
          cycle_anchor_date?: string
          dance_style_id?: string | null
          id?: string
          intro_price?: number | null
          intro_regular_price?: number | null
          name?: string | null
          pending_effective_date?: string | null
          pending_price?: number | null
          pending_price_date?: string | null
          pending_price_old?: number | null
          pending_status?: string | null
          price?: number | null
          price_notice_sent_at?: string | null
          status?: string
          student_price?: boolean
          upgrade_requested_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_dance_style_id_fkey"
            columns: ["dance_style_id"]
            isOneToOne: false
            referencedRelation: "dance_styles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          cancellation_lead_days: number
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          created_at: string
          customer_id: string
          dance_role: string | null
          event_id: string
          id: string
          payment_method: string
          price: number
          status: string
          terms_accepted_at: string | null
          terms_version: string | null
          ticket_type_id: string | null
          unit_id: string | null
          wants_student_price: boolean
        }
        Insert: {
          cancellation_lead_days?: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          created_at?: string
          customer_id: string
          dance_role?: string | null
          event_id: string
          id?: string
          payment_method: string
          price: number
          status?: string
          terms_accepted_at?: string | null
          terms_version?: string | null
          ticket_type_id?: string | null
          unit_id?: string | null
          wants_student_price?: boolean
        }
        Update: {
          cancellation_lead_days?: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          created_at?: string
          customer_id?: string
          dance_role?: string | null
          event_id?: string
          id?: string
          payment_method?: string
          price?: number
          status?: string
          terms_accepted_at?: string | null
          terms_version?: string | null
          ticket_type_id?: string | null
          unit_id?: string | null
          wants_student_price?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tickets_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_ticket_type_id_fkey"
            columns: ["ticket_type_id"]
            isOneToOne: false
            referencedRelation: "event_ticket_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "event_units"
            referencedColumns: ["id"]
          },
        ]
      }
      trial_followups: {
        Row: {
          booking_id: string
          contacted: boolean
          contacted_at: string | null
          created_at: string
          id: string
          note: string | null
          updated_at: string
        }
        Insert: {
          booking_id: string
          contacted?: boolean
          contacted_at?: string | null
          created_at?: string
          id?: string
          note?: string | null
          updated_at?: string
        }
        Update: {
          booking_id?: string
          contacted?: boolean
          contacted_at?: string | null
          created_at?: string
          id?: string
          note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trial_followups_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "course_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      video_set_lesson_videos: {
        Row: {
          created_at: string
          id: string
          lesson_id: string
          position: number
          url: string
        }
        Insert: {
          created_at?: string
          id?: string
          lesson_id: string
          position?: number
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string
          position?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_set_lesson_videos_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "video_set_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      video_set_lessons: {
        Row: {
          created_at: string
          customer_video_url: string | null
          id: string
          position: number
          title: string
          video_set_id: string
        }
        Insert: {
          created_at?: string
          customer_video_url?: string | null
          id?: string
          position?: number
          title: string
          video_set_id: string
        }
        Update: {
          created_at?: string
          customer_video_url?: string | null
          id?: string
          position?: number
          title?: string
          video_set_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_set_lessons_video_set_id_fkey"
            columns: ["video_set_id"]
            isOneToOne: false
            referencedRelation: "video_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      video_sets: {
        Row: {
          created_at: string
          id: string
          level: string | null
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          level?: string | null
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string | null
          name?: string
        }
        Relationships: []
      }
      waitlist_entries: {
        Row: {
          chosen_date: string
          course_id: string
          created_at: string
          customer_id: string
          dance_role: string | null
          desired_plan: string
          id: string
          terms_accepted_at: string | null
          terms_version: string | null
        }
        Insert: {
          chosen_date: string
          course_id: string
          created_at?: string
          customer_id: string
          dance_role?: string | null
          desired_plan: string
          id?: string
          terms_accepted_at?: string | null
          terms_version?: string | null
        }
        Update: {
          chosen_date?: string
          course_id?: string
          created_at?: string
          customer_id?: string
          dance_role?: string | null
          desired_plan?: string
          id?: string
          terms_accepted_at?: string | null
          terms_version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_entries_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "teacher_directory"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      course_members: {
        Row: {
          course_id: string | null
          customer_id: string | null
          dance_role: string | null
          quelle: string | null
          subscription_id: string | null
        }
        Relationships: []
      }
      teacher_directory: {
        Row: {
          full_name: string | null
          id: string | null
        }
        Insert: {
          full_name?: string | null
          id?: string | null
        }
        Update: {
          full_name?: string | null
          id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      abo_normalpreis: {
        Args: { p_subscription_id: string }
        Returns: number
      }
      abo_kuendigungsfenster: {
        Args: { p_subscription_id: string }
        Returns: {
          zyklusschluss: string
          frist: string
          wirksam_zum: string
          frist_abgelaufen: boolean
        }[]
      }
      add_course_to_flatrate: {
        Args: {
          p_course_id: string
          p_dance_role?: string
          p_prerequisite_confirmed?: boolean
        }
        Returns: {
          course_id: string
          created_at: string
          customer_id: string
          dance_role: string | null
          ended_on: string | null
          id: string
          started_on: string
          subscription_id: string
        }
        SetofOptions: {
          from: "*"
          to: "course_memberships"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_add_course_membership: {
        Args: {
          p_course_id: string
          p_customer_id: string
          p_dance_role?: string
          p_ignore_capacity?: boolean
        }
        Returns: {
          course_id: string
          created_at: string
          customer_id: string
          dance_role: string | null
          ended_on: string | null
          id: string
          started_on: string
          subscription_id: string
        }
        SetofOptions: {
          from: "*"
          to: "course_memberships"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_count_mandate_iban_sharers: {
        Args: { p_mandate_id: string }
        Returns: number
      }
      admin_list_customer_emails: {
        Args: never
        Returns: {
          email: string
          id: string
        }[]
      }
      admin_list_failed_notifications: {
        Args: { p_limit?: number }
        Returns: {
          created_at: string
          customer_name: string
          email_status: string
          error_detail: string
          event_type: string
          id: string
          processed_at: string
          push_status: string
        }[]
      }
      admin_remove_course_membership: {
        Args: { p_course_id: string; p_customer_id: string }
        Returns: number
      }
      admin_sitzungen_beenden: { Args: { p_user_id: string }; Returns: number }
      admin_ticket_stornieren: {
        Args: { p_grund?: string; p_guthaben?: boolean; p_ticket_id: string }
        Returns: Json
      }
      aktive_flatrate: { Args: { p_customer_id: string }; Returns: string }
      assert_valid_terms_version: {
        Args: { p_version: string }
        Returns: string
      }
      cancel_event_ticket: {
        Args: { p_ticket_id: string }
        Returns: {
          cancellation_lead_days: number
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          created_at: string
          customer_id: string
          dance_role: string | null
          event_id: string
          id: string
          payment_method: string
          price: number
          status: string
          terms_accepted_at: string | null
          terms_version: string | null
          ticket_type_id: string | null
          unit_id: string | null
          wants_student_price: boolean
        }
        SetofOptions: {
          from: "*"
          to: "tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      check_coupon_code: {
        Args: { p_code: string }
        Returns: {
          code_kind: string
          discount_amount: number
          discount_scope: string
          discount_type: string
          rate_limited: boolean
          valid: boolean
        }[]
      }
      checkin_event_guest: {
        Args: { p_event_id: string; p_guest_id: string; p_unit_id?: string }
        Returns: {
          created_at: string
          created_by: string | null
          dance_role: string | null
          event_id: string
          id: string
          name: string
          note: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_guests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      checkin_event_ticket: {
        Args: { p_event_id: string; p_ticket_id: string; p_unit_id?: string }
        Returns: {
          cancellation_lead_days: number
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          created_at: string
          customer_id: string
          dance_role: string | null
          event_id: string
          id: string
          payment_method: string
          price: number
          status: string
          terms_accepted_at: string | null
          terms_version: string | null
          ticket_type_id: string | null
          unit_id: string | null
          wants_student_price: boolean
        }
        SetofOptions: {
          from: "*"
          to: "tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      count_my_recent_attendance: { Args: never; Returns: number }
      create_invoice_document: {
        Args: {
          p_amount: number
          p_document_type: string
          p_invoice_id: string
          p_reason: string
          p_refunded_externally?: boolean
        }
        Returns: {
          bounce_fee: number
          bounced_at: string | null
          cancels_invoice_id: string | null
          collection_item_id: string | null
          created_at: string
          customer_id: string
          description: string
          document_type: string
          gross_amount: number
          id: string
          invoice_date: string
          invoice_number: string
          reason: string | null
          refunded_externally: boolean
          reminded_at: string | null
          settled_at: string | null
          vat_rate: number
        }
        SetofOptions: {
          from: "*"
          to: "invoices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_invoices_for_collection_run: {
        Args: { p_run_id: string }
        Returns: undefined
      }
      create_regular_course_booking: {
        Args: {
          p_chosen_date: string
          p_coupon_code?: string
          p_course_id: string
          p_dance_role?: string
          p_desired_plan: string
          p_note: string
          p_prerequisite_confirmed?: boolean
          p_terms_accepted?: boolean
          p_terms_version?: string
          p_wants_student_price?: boolean
        }
        Returns: {
          chosen_date: string
          coupon_id: string | null
          course_id: string
          created_at: string
          customer_id: string
          dance_role: string | null
          desired_plan: string | null
          guest_slot_id: string | null
          id: string
          note: string | null
          price: number | null
          status: string
          subscription_id: string | null
          terms_accepted_at: string | null
          terms_version: string | null
          type: string
          wants_student_price: boolean | null
        }
        SetofOptions: {
          from: "*"
          to: "course_bookings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_self_service_booking: {
        Args: {
          p_chosen_date: string
          p_course_id: string
          p_dance_role?: string
          p_prerequisite_confirmed?: boolean
          p_terms_accepted?: boolean
          p_terms_version?: string
          p_type: string
          p_wants_student_price?: boolean
        }
        Returns: {
          chosen_date: string
          coupon_id: string | null
          course_id: string
          created_at: string
          customer_id: string
          dance_role: string | null
          desired_plan: string | null
          guest_slot_id: string | null
          id: string
          note: string | null
          price: number | null
          status: string
          subscription_id: string | null
          terms_accepted_at: string | null
          terms_version: string | null
          type: string
          wants_student_price: boolean | null
        }
        SetofOptions: {
          from: "*"
          to: "course_bookings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      current_role: { Args: never; Returns: string }
      customer_credit_balance: {
        Args: { p_customer_id: string }
        Returns: number
      }
      enqueue_notification: {
        Args: {
          p_customer_id: string
          p_dedupe_key?: string
          p_event_type: string
          p_payload: Json
        }
        Returns: undefined
      }
      gastplatz_absagen: { Args: { p_booking_id: string }; Returns: undefined }
      gastplatz_empfaenger: {
        Args: { p_slot_id: string }
        Returns: {
          customer_id: string
        }[]
      }
      gastplatz_zusagen: {
        Args: { p_level_bestaetigt: boolean; p_slot_id: string }
        Returns: string
      }
      generate_referral_code: { Args: never; Returns: string }
      get_course_active_subscribers: {
        Args: { p_course_ids: string[] }
        Returns: {
          course_id: string
          customer_id: string
        }[]
      }
      get_course_attendance_dates: {
        Args: { p_course_ids: string[] }
        Returns: {
          course_id: string
          occurrence_date: string
        }[]
      }
      get_course_attendance_roster: {
        Args: { p_course_id: string; p_occurrence_date: string }
        Returns: {
          customer_id: string
          full_name: string
          self_checked_in: boolean
          source: string
          status: string
        }[]
      }
      get_course_cash_payers: {
        Args: { p_course_id: string }
        Returns: {
          amount_due: number
          bezahlt: number
          customer_id: string
          eigener_kurs: boolean
          entry_id: string
          full_name: string
          ist_flatrate: boolean
          letzte_zahlung: string | null
          letzte_zahlung_id: string | null
          note: string | null
          pass_stil: string | null
          /** PROJ-98: offener Rest aus dem juengsten abgeschlossenen Zyklus. */
          rest_vorher: number
          subscription_id: string
          subscription_name: string | null
          /** PROJ-98: bis wann dieser vorige Zyklus ging. */
          vorher_bis: string | null
        }[]
      }
      /** PROJ-109: Zahlt bar ja/nein und der Zyklusstand je Abo dieses Kurses. */
      get_course_payment_state: {
        Args: { p_course_id: string }
        Returns: {
          betrag: number | null
          betrag_vorher: number | null
          bezahlt: number | null
          bezahlt_vorher: number | null
          customer_id: string
          hat_eintrag: boolean
          ist_flatrate: boolean
          subscription_id: string
          vorher_bis: string | null
          vorher_von: string | null
          zahlt_bar: boolean
          zyklus_bis: string | null
          zyklus_von: string | null
        }[]
      }
      /** PROJ-109: Kursplatz beenden und Barzahler-Eintrag entfernen in einem Vorgang. */
      barzahler_austragen: {
        Args: { p_course_id: string; p_subscription_id: string; p_ganz?: boolean }
        Returns: {
          abo_beendet: boolean
          abo_endet_am: string | null
          eintrag_entfernt: boolean
          nachgeruckt: number
          platz_beendet: boolean
        }[]
      }
      /** PROJ-109: Das Barzahler-Archiv fuer vergangene gemeinsame Zyklen nachziehen. */
      barzyklen_nachziehen: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_course_cash_candidates: {
        Args: { p_course_id: string }
        Returns: {
          customer_id: string
          full_name: string
          ist_flatrate: boolean
          pass_stil: string | null
          price: number | null
          subscription_id: string
          subscription_name: string | null
          /** PROJ-99: Betrag aus dem vorigen Zyklus, null wenn er dort nicht stand. */
          voriger_betrag: number | null
        }[]
      }
      add_cash_entry: {
        Args: { p_subscription_id: string; p_amount: number; p_note?: string | null }
        Returns: {
          amount_due: number
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          note: string | null
          subscription_id: string
        }
      }
      set_cash_entry_note: {
        Args: { p_entry_id: string; p_note: string | null }
        Returns: {
          amount_due: number
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          note: string | null
          subscription_id: string
        }
      }
      update_cash_entry: {
        Args: { p_entry_id: string; p_amount: number }
        Returns: {
          amount_due: number
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          subscription_id: string
        }
      }
      remove_cash_entry: {
        Args: { p_entry_id: string }
        Returns: boolean
      }
      close_cash_cycle: {
        Args: { p_ends_on: string }
        Returns: {
          abgeschrieben: number
          entfernt: number
          geblieben: number
          zyklus_id: string
        }[]
      }
      undo_cash_cycle: {
        Args: Record<string, never>
        Returns: number
      }
      get_cash_cycle_preview: {
        Args: { p_ends_on: string }
        Returns: {
          amount_due: number
          bezahlt_bis: number
          customer_id: string
          full_name: string
          geht: boolean
          offen: number
          spaet_betrag: number
          spaet_tag: string | null
          subscription_id: string
        }[]
      }
      finanz_einnahmen_je_art: {
        Args: { p_bis: string; p_von: string }
        Returns: {
          art: string
          betrag: number
          zaehlt: boolean
        }[]
      }
      finanz_einnahmen_je_kurs: {
        Args: { p_bis: string; p_von: string }
        Returns: {
          betrag: number
          kurs_id: string | null
          zuordnung: string
        }[]
      }
      finanz_einnahmen_je_tag: {
        Args: { p_bis: string; p_von: string }
        Returns: {
          betrag: number
          datum: string
        }[]
      }
      showgruppen_betraege_nachtragen: {
        Args: Record<string, never>
        Returns: number
      }
      get_cash_cycles: {
        Args: Record<string, never>
        Returns: {
          closed_at: string
          closed_by_name: string | null
          cycle_id: string
          eingesammelt: number
          eintraege: number
          ends_on: string
          geschuldet: number
          kann_zurueck: boolean
          offen: number
          starts_on: string
        }[]
      }
      get_cash_archive_entries: {
        Args: { p_customer_id?: string | null }
        Returns: {
          amount_due: number
          archiv_id: string
          cycle_id: string
          customer_id: string
          ends_on: string
          full_name: string
          gezahlt: number
          ist_flatrate: boolean
          note: string | null
          pass_stil: string | null
          starts_on: string
          subscription_id: string
          subscription_name: string | null
        }[]
      }
      get_course_dance_roles: {
        Args: { p_course_ids: string[] }
        Returns: {
          course_id: string
          customer_id: string
          dance_role: string
        }[]
      }
      get_course_member_ids: {
        Args: { p_course_id: string }
        Returns: {
          customer_id: string
        }[]
      }
      get_course_occupancy: {
        Args: never
        Returns: {
          course_id: string
          occupied_count: number
        }[]
      }
      get_course_participants: {
        Args: { p_course_ids: string[] }
        Returns: {
          birthdate: string
          customer_id: string
          full_name: string
        }[]
      }
      get_course_role_balance: {
        Args: never
        Returns: {
          course_id: string
          course_name: string
          fehlende_anzahl: number
          fehlende_rolle: string
          follower_count: number
          leader_count: number
          max_role_difference: number
        }[]
      }
      get_course_session_note: {
        Args: { p_course_id: string; p_occurrence_date: string }
        Returns: string
      }
      get_course_trial_bookings: {
        Args: { p_bis: string; p_course_ids: string[]; p_von: string }
        Returns: {
          chosen_date: string
          course_id: string
          customer_id: string
          id: string
        }[]
      }
      get_event_occupancy: {
        Args: never
        Returns: {
          event_id: string
          ticket_count: number
        }[]
      }
      get_event_type_occupancy: {
        Args: { p_event_id: string }
        Returns: {
          ticket_count: number
          ticket_type_id: string
        }[]
      }
      get_event_unit_occupancy: {
        Args: { p_event_id: string }
        Returns: {
          ticket_count: number
          unit_id: string
        }[]
      }
      get_last_session_notes: {
        Args: { p_course_ids: string[] }
        Returns: {
          course_id: string
          note: string
          occurrence_date: string
        }[]
      }
      get_my_todays_attendance: {
        Args: never
        Returns: {
          course_id: string
          status: string
        }[]
      }
      grant_customer_credit: {
        Args: { p_amount: number; p_customer_id: string; p_reason: string }
        Returns: {
          amount: number
          collection_item_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          origin: string
          reason: string | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      grant_pending_referral_rewards: {
        Args: never
        Returns: {
          referee_amount: number
          referee_id: string
          referrer_amount: number
          referrer_balance: number
          referrer_id: string
        }[]
      }
      ferientage_zwischen: { Args: { p_von: string; p_bis: string }; Returns: number }
      heute_wien: { Args: never; Returns: string }
      is_course_teacher: { Args: { p_course_id: string }; Returns: boolean }
      join_waitlist: {
        Args: {
          p_chosen_date: string
          p_course_id: string
          p_dance_role?: string
          p_desired_plan: string
          p_terms_accepted?: boolean
          p_terms_version?: string
        }
        Returns: {
          chosen_date: string
          course_id: string
          created_at: string
          customer_id: string
          dance_role: string | null
          desired_plan: string
          id: string
          terms_accepted_at: string | null
          terms_version: string | null
        }
        SetofOptions: {
          from: "*"
          to: "waitlist_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      kurs_belegung: { Args: { p_course_id: string }; Returns: number }
      kurs_rollenanzahl: {
        Args: { p_course_id: string; p_rolle: string }
        Returns: number
      }
      kursabend_beginn: {
        Args: { p_course_id: string; p_datum: string }
        Returns: string
      }
      laufender_barzyklus_beginn: { Args: never; Returns: string | null }
      laufender_barzyklus_ende: { Args: never; Returns: string | null }
      letztes_barzyklus_ende: { Args: never; Returns: string | null }
      level_rang: { Args: { p_level: string }; Returns: number }
      list_attendance_eligible_customers: {
        Args: never
        Returns: {
          customer_id: string
          full_name: string
        }[]
      }
      list_my_waitlist: {
        Args: never
        Returns: {
          chosen_date: string
          course_id: string
          created_at: string
          desired_plan: string
          id: string
          position: number
        }[]
      }
      mark_attendance: {
        Args: {
          p_course_id: string
          p_customer_id: string
          p_occurrence_date: string
          p_status: string
        }
        Returns: undefined
      }
      naechste_faelligkeit: { Args: { p_letzter: string }; Returns: string }
      next_cycle_end: { Args: { p_anchor: string }; Returns: string }
      promote_waitlist_for_course: {
        Args: { p_course_id: string }
        Returns: number
      }
      promote_waitlist_internal: {
        Args: { p_course_id: string }
        Returns: number
      }
      purchase_event_ticket: {
        Args: {
          p_dance_role?: string
          p_event_id: string
          p_payment_method: string
          p_terms_accepted?: boolean
          p_terms_version?: string
          p_ticket_type_id?: string
          p_unit_id?: string
          p_wants_student_price: boolean
        }
        Returns: {
          cancellation_lead_days: number
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          created_at: string
          customer_id: string
          dance_role: string | null
          event_id: string
          id: string
          payment_method: string
          price: number
          status: string
          terms_accepted_at: string | null
          terms_version: string | null
          ticket_type_id: string | null
          unit_id: string | null
          wants_student_price: boolean
        }
        SetofOptions: {
          from: "*"
          to: "tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rebook_self_service_booking: {
        Args: {
          p_booking_id: string
          p_chosen_date: string
          p_course_id: string
          p_prerequisite_confirmed?: boolean
          p_terms_accepted?: boolean
          p_terms_version?: string
        }
        Returns: {
          chosen_date: string
          coupon_id: string | null
          course_id: string
          created_at: string
          customer_id: string
          dance_role: string | null
          desired_plan: string | null
          guest_slot_id: string | null
          id: string
          note: string | null
          price: number | null
          status: string
          subscription_id: string | null
          terms_accepted_at: string | null
          terms_version: string | null
          type: string
          wants_student_price: boolean | null
        }
        SetofOptions: {
          from: "*"
          to: "course_bookings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      redeem_coupon_for_booking: {
        Args: { p_booking_id: string }
        Returns: {
          discount_amount: number
          discount_type: string
        }[]
      }
      redeem_customer_credit: {
        Args: {
          p_collection_item_id: string
          p_customer_id: string
          p_max_amount: number
        }
        Returns: number
      }
      release_collection_run: {
        Args: { p_run_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          due_date: string
          id: string
          released_at: string | null
          released_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "sepa_collection_runs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      remove_course_from_flatrate: {
        Args: { p_course_id: string }
        Returns: number
      }
      require_dance_role: {
        Args: { p_course_id: string; p_dance_role: string }
        Returns: undefined
      }
      resolve_plan_price: {
        Args: {
          p_course_id: string
          p_desired_plan: string
          p_wants_student_price?: boolean
        }
        Returns: number
      }
      return_collection_item_credit: {
        Args: { p_collection_item_id: string }
        Returns: number
      }
      self_reactivate_subscription: {
        Args: { p_subscription_id: string }
        Returns: {
          cancelled_at: string | null
          course_id: string | null
          created_at: string
          customer_id: string
          cycle_anchor_date: string
          id: string
          name: string | null
          pending_effective_date: string | null
          pending_status: string | null
          price: number | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "subscriptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      self_schedule_subscription_change: {
        Args: { p_new_pending_status: string; p_subscription_id: string }
        Returns: {
          cancelled_at: string | null
          course_id: string | null
          created_at: string
          customer_id: string
          cycle_anchor_date: string
          id: string
          name: string | null
          pending_effective_date: string | null
          pending_status: string | null
          price: number | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "subscriptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_surcharges_to_run: {
        Args: { p_run_id: string }
        Returns: number
      }
      flatrate_upgrade_anrechnung: {
        Args: { p_customer_id: string }
        Returns: {
          art: string
          betrag: number
          bezeichnung: string | null
          eingang: string
          subscription_id: string
        }[]
      }
      flatrate_upgrade_angerechnet: {
        Args: { p_customer_id: string }
        Returns: number
      }
      flatrate_upgrade_moeglich: {
        Args: { p_subscription_id: string }
        Returns: boolean
      }
      flatrate_upgrade_zyklus_wird_abgebucht: {
        Args: { p_subscription_id: string }
        Returns: boolean
      }
      request_flatrate_upgrade: {
        Args: { p_subscription_id: string }
        Returns: {
          cancelled_at: string | null
          course_id: string | null
          created_at: string
          customer_id: string
          cycle_anchor_date: string
          id: string
          name: string | null
          pending_effective_date: string | null
          pending_status: string | null
          price: number | null
          status: string
          upgrade_requested_at: string | null
        }
      }
      studentenpreis_auskunft: {
        Args: Record<PropertyKey, never>
        Returns: {
          moeglich: boolean
          grund: string
        }[]
      }
      studentenpreis_erlaubt: {
        Args: {
          p_customer_id: string
          p_stichtag?: string
        }
        Returns: boolean
      }
      withdraw_flatrate_upgrade: {
        Args: { p_subscription_id: string }
        Returns: boolean
      }
      confirm_flatrate_upgrade: {
        Args: { p_subscription_id: string; p_student?: boolean; p_differenz?: number | null }
        Returns: {
          cancelled_at: string | null
          course_id: string | null
          created_at: string
          customer_id: string
          cycle_anchor_date: string
          id: string
          name: string | null
          pending_effective_date: string | null
          pending_status: string | null
          price: number | null
          status: string
          upgrade_requested_at: string | null
        }
      }
      decline_flatrate_upgrade: {
        Args: { p_subscription_id: string }
        Returns: boolean
      }
      self_switch_subscription_course: {
        Args: { p_new_course_id: string; p_subscription_id: string }
        Returns: {
          cancelled_at: string | null
          course_id: string | null
          created_at: string
          customer_id: string
          cycle_anchor_date: string
          id: string
          name: string | null
          pending_effective_date: string | null
          pending_status: string | null
          price: number | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "subscriptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      self_toggle_attendance: { Args: { p_course_id: string }; Returns: string }
      self_undo_pending_change: {
        Args: { p_subscription_id: string }
        Returns: {
          cancelled_at: string | null
          course_id: string | null
          created_at: string
          customer_id: string
          cycle_anchor_date: string
          id: string
          name: string | null
          pending_effective_date: string | null
          pending_status: string | null
          price: number | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "subscriptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_cash_payment: {
        Args: { p_entry_id: string; p_amount?: number | null }
        Returns: {
          amount: number
          collected_by: string | null
          created_at: string
          customer_id: string
          id: string
          paid_on: string
          subscription_id: string
        }
      }
      undo_cash_payment: {
        Args: { p_payment_id: string }
        Returns: boolean
      }
      upsert_session_note: {
        Args: { p_course_id: string; p_note: string; p_occurrence_date: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
