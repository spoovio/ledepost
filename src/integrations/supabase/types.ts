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
      app_settings: {
        Row: {
          id: boolean
          reader_signup_limit: number
          updated_at: string
        }
        Insert: {
          id?: boolean
          reader_signup_limit?: number
          updated_at?: string
        }
        Update: {
          id?: boolean
          reader_signup_limit?: number
          updated_at?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          created_at: string
          email: string | null
          id: string
          message: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          message: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          user_id?: string | null
        }
        Relationships: []
      }
      must_reads: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          newsroom_name: string | null
          newsroom_slug: string | null
          note: string | null
          position: number
          published_at: string | null
          story_slug: string
          summary: string | null
          title: string
          url: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          newsroom_name?: string | null
          newsroom_slug?: string | null
          note?: string | null
          position?: number
          published_at?: string | null
          story_slug: string
          summary?: string | null
          title?: string
          url?: string
          user_id: string
        }
        Update: {
          note?: string | null
          position?: number
        }
        Relationships: []
      }
      newsroom_claims: {
        Row: {
          created_at: string
          email: string
          id: string
          method: Database["public"]["Enums"]["claim_method"]
          newsroom_id: string
          notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          method: Database["public"]["Enums"]["claim_method"]
          newsroom_id: string
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["claim_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          method?: Database["public"]["Enums"]["claim_method"]
          newsroom_id?: string
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["claim_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsroom_claims_newsroom_id_fkey"
            columns: ["newsroom_id"]
            isOneToOne: false
            referencedRelation: "newsrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      newsroom_domain_changes: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          new_website: string
          newsroom_id: string
          old_website: string | null
          reviewed: boolean
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          new_website: string
          newsroom_id: string
          old_website?: string | null
          reviewed?: boolean
        }
        Update: {
          reviewed?: boolean
        }
        Relationships: []
      }
      newsroom_members: {
        Row: {
          created_at: string
          id: string
          is_owner: boolean
          newsroom_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_owner?: boolean
          newsroom_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_owner?: boolean
          newsroom_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsroom_members_newsroom_id_fkey"
            columns: ["newsroom_id"]
            isOneToOne: false
            referencedRelation: "newsrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      newsroom_submissions: {
        Row: {
          contact_email: string
          created_at: string
          id: string
          location: string | null
          name: string
          notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_by: string | null
          updated_at: string
          website: string
        }
        Insert: {
          contact_email: string
          created_at?: string
          id?: string
          location?: string | null
          name: string
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by?: string | null
          updated_at?: string
          website: string
        }
        Update: {
          contact_email?: string
          created_at?: string
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by?: string | null
          updated_at?: string
          website?: string
        }
        Relationships: []
      }
      newsroom_suggestions: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          image_url: string | null
          newsroom_id: string
          position: number
          published_at: string | null
          source_name: string
          source_newsroom_id: string | null
          story_slug: string | null
          summary: string
          title: string
          url: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          newsroom_id: string
          position?: number
          published_at?: string | null
          source_name: string
          source_newsroom_id?: string | null
          story_slug?: string | null
          summary?: string
          title: string
          url: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          newsroom_id?: string
          position?: number
          published_at?: string | null
          source_name?: string
          source_newsroom_id?: string | null
          story_slug?: string | null
          summary?: string
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsroom_suggestions_newsroom_id_fkey"
            columns: ["newsroom_id"]
            isOneToOne: false
            referencedRelation: "newsrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newsroom_suggestions_source_newsroom_id_fkey"
            columns: ["source_newsroom_id"]
            isOneToOne: false
            referencedRelation: "newsrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newsroom_suggestions_story_slug_fkey"
            columns: ["story_slug"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["slug"]
          },
        ]
      }
      newsroom_updates: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          id: string
          is_hidden: boolean
          link_url: string | null
          newsroom_id: string
          title: string
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          link_url?: string | null
          newsroom_id: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          link_url?: string | null
          newsroom_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsroom_updates_newsroom_id_fkey"
            columns: ["newsroom_id"]
            isOneToOne: false
            referencedRelation: "newsrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      newsrooms: {
        Row: {
          article_url_pattern: string | null
          content_mode: Database["public"]["Enums"]["content_mode"]
          created_at: string
          feed_url: string | null
          id: string
          is_paywalled: boolean
          last_scraped_at: string | null
          location: string | null
          logo_url: string | null
          name: string
          newsletter_url: string | null
          pending_website: string | null
          pending_website_requested_at: string | null
          social_links: Json
          sitemap_url: string | null
          slug: string
          support_url: string | null
          updated_at: string
          website: string | null
        }
        Insert: {
          article_url_pattern?: string | null
          content_mode?: Database["public"]["Enums"]["content_mode"]
          created_at?: string
          feed_url?: string | null
          id?: string
          is_paywalled?: boolean
          last_scraped_at?: string | null
          location?: string | null
          logo_url?: string | null
          name: string
          newsletter_url?: string | null
          pending_website?: string | null
          pending_website_requested_at?: string | null
          social_links?: Json
          sitemap_url?: string | null
          slug: string
          support_url?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          article_url_pattern?: string | null
          content_mode?: Database["public"]["Enums"]["content_mode"]
          created_at?: string
          feed_url?: string | null
          id?: string
          is_paywalled?: boolean
          last_scraped_at?: string | null
          location?: string | null
          logo_url?: string | null
          name?: string
          newsletter_url?: string | null
          pending_website?: string | null
          pending_website_requested_at?: string | null
          social_links?: Json
          sitemap_url?: string | null
          slug?: string
          support_url?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          id: string
          sent_at: string
          story_id: string | null
          subscription_id: string
          update_id: string | null
        }
        Insert: {
          id?: string
          sent_at?: string
          story_id?: string | null
          subscription_id: string
          update_id?: string | null
        }
        Update: {
          id?: string
          sent_at?: string
          story_id?: string | null
          subscription_id?: string
          update_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_log_update_id_fkey"
            columns: ["update_id"]
            isOneToOne: false
            referencedRelation: "newsroom_updates"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          kind: string
          last_story_id: string | null
          newsroom_id: string
          read_at: string | null
          story_count: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          last_story_id?: string | null
          newsroom_id: string
          read_at?: string | null
          story_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          last_story_id?: string | null
          newsroom_id?: string
          read_at?: string | null
          story_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_newsroom_id_fkey"
            columns: ["newsroom_id"]
            isOneToOne: false
            referencedRelation: "newsrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"]
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      public_profiles: {
        Row: {
          bio: string | null
          created_at: string
          display_name: string
          is_public: boolean
          updated_at: string
          user_id: string
          username: string
        }
        Insert: {
          bio?: string | null
          created_at?: string
          display_name: string
          is_public?: boolean
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          display_name?: string
          is_public?: boolean
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      signup_waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
          source: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          source?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          source?: string | null
        }
        Relationships: []
      }
      stories: {
        Row: {
          added_by: string | null
          categories: Database["public"]["Enums"]["story_category"][]
          category: Database["public"]["Enums"]["story_category"] | null
          consecutive_failures: number
          created_at: string
          dead_since: string | null
          featured_at: string | null
          featured_image: string | null
          id: string
          is_hidden: boolean
          last_checked_at: string | null
          last_status: number | null
          newsroom_id: string
          published_at: string
          slug: string
          source: Database["public"]["Enums"]["story_source"]
          summary: string | null
          title: string
          updated_at: string
          url: string | null
        }
        Insert: {
          added_by?: string | null
          categories?: Database["public"]["Enums"]["story_category"][]
          category?: Database["public"]["Enums"]["story_category"] | null
          consecutive_failures?: number
          created_at?: string
          dead_since?: string | null
          featured_at?: string | null
          featured_image?: string | null
          id?: string
          is_hidden?: boolean
          last_checked_at?: string | null
          last_status?: number | null
          newsroom_id: string
          published_at?: string
          slug: string
          source?: Database["public"]["Enums"]["story_source"]
          summary?: string | null
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          added_by?: string | null
          categories?: Database["public"]["Enums"]["story_category"][]
          category?: Database["public"]["Enums"]["story_category"] | null
          consecutive_failures?: number
          created_at?: string
          dead_since?: string | null
          featured_at?: string | null
          featured_image?: string | null
          id?: string
          is_hidden?: boolean
          last_checked_at?: string | null
          last_status?: number | null
          newsroom_id?: string
          published_at?: string
          slug?: string
          source?: Database["public"]["Enums"]["story_source"]
          summary?: string | null
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stories_newsroom_id_fkey"
            columns: ["newsroom_id"]
            isOneToOne: false
            referencedRelation: "newsrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      user_bookmarks: {
        Row: {
          created_at: string
          id: string
          story_slug: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          story_slug: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          story_slug?: string
          user_id?: string
        }
        Relationships: []
      }
      user_follows: {
        Row: {
          created_at: string
          id: string
          newsroom_slug: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          newsroom_slug: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          newsroom_slug?: string
          user_id?: string
        }
        Relationships: []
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claimed_newsroom_ids: { Args: never; Returns: string[] }
      delete_old_stories: { Args: never; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_newsroom_owner: {
        Args: { _newsroom_id: string; _user_id: string }
        Returns: boolean
      }
      transfer_newsroom_ownership: {
        Args: { _new_owner_email: string; _newsroom_id: string }
        Returns: string
      }
      request_newsroom_move: {
        Args: { _new_website: string; _newsroom_id: string }
        Returns: string
      }
      cancel_newsroom_move: {
        Args: { _newsroom_id: string }
        Returns: undefined
      }
      newsroom_follower_count: {
        Args: { _newsroom_id: string }
        Returns: number
      }
      newsroom_location_options: { Args: never; Returns: string[] }
      normalize_url: { Args: { _url: string }; Returns: string }
      reader_signup_status: { Args: never; Returns: Json }
    }
    Enums: {
      account_type: "reader" | "newsroom"
      app_role: "admin" | "moderator" | "user"
      claim_method: "email_domain" | "manual"
      claim_status: "pending" | "approved" | "rejected"
      content_mode: "auto" | "curated" | "both"
      story_category:
        | "environment"
        | "health"
        | "justice"
        | "migration"
        | "politics"
        | "technology"
      story_source: "auto" | "manual"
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
      account_type: ["reader", "newsroom"],
      app_role: ["admin", "moderator", "user"],
      claim_method: ["email_domain", "manual"],
      claim_status: ["pending", "approved", "rejected"],
      content_mode: ["auto", "curated", "both"],
      story_category: [
        "environment",
        "health",
        "justice",
        "migration",
        "politics",
        "technology",
      ],
      story_source: ["auto", "manual"],
    },
  },
} as const
