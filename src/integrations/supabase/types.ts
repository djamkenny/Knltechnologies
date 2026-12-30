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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      account_activations: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          notification_status: string
          notified_at: string | null
          updated_at: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          notification_status?: string
          notified_at?: string | null
          updated_at?: string
          user_id: string
          verified_at: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          notification_status?: string
          notified_at?: string | null
          updated_at?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      affiliate_bio_pages: {
        Row: {
          avatar_url: string | null
          created_at: string
          handle: string
          id: string
          intro: string
          partner_id: string | null
          platform: string
          published: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          handle: string
          id?: string
          intro?: string
          partner_id?: string | null
          platform?: string
          published?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          handle?: string
          id?: string
          intro?: string
          partner_id?: string | null
          platform?: string
          published?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_bio_pages_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_clicks: {
        Row: {
          account_ref: string
          content_id: string | null
          country: string | null
          created_at: string
          id: string
          is_bot: boolean
          link_id: string
          partner_id: string | null
          platform: string
          referrer: string | null
          subid: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          account_ref?: string
          content_id?: string | null
          country?: string | null
          created_at?: string
          id?: string
          is_bot?: boolean
          link_id: string
          partner_id?: string | null
          platform?: string
          referrer?: string | null
          subid?: string
          user_agent?: string | null
        }
        Update: {
          account_ref?: string
          content_id?: string | null
          country?: string | null
          created_at?: string
          id?: string
          is_bot?: boolean
          link_id?: string
          partner_id?: string | null
          platform?: string
          referrer?: string | null
          subid?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_clicks_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_clicks_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "affiliate_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_clicks_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_conversions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          link_id: string | null
          notes: string
          occurred_on: string
          partner_id: string | null
          platform: string
          program_id: string | null
          status: string
          subid: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          link_id?: string | null
          notes?: string
          occurred_on?: string
          partner_id?: string | null
          platform?: string
          program_id?: string | null
          status?: string
          subid?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          link_id?: string | null
          notes?: string
          occurred_on?: string
          partner_id?: string | null
          platform?: string
          program_id?: string | null
          status?: string
          subid?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_conversions_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "affiliate_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_conversions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_conversions_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "affiliate_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_engine: {
        Row: {
          auto_publish: boolean
          channels: NonNullable<Json>
          created_at: string
          enabled: boolean
          formats: NonNullable<Json>
          frequency_hours: number
          last_error: string | null
          last_run_at: string | null
          last_status: string | null
          media_mode: string
          notes: string
          partner_id: string
          posts_per_run: number
          programs: NonNullable<Json>
          runs: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_publish?: boolean
          channels?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          formats?: NonNullable<Json>
          frequency_hours?: number
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          media_mode?: string
          notes?: string
          partner_id: string
          posts_per_run?: number
          programs?: NonNullable<Json>
          runs?: number
          updated_at?: string
        }
        Update: {
          auto_publish?: boolean
          channels?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          formats?: NonNullable<Json>
          frequency_hours?: number
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          media_mode?: string
          notes?: string
          partner_id?: string
          posts_per_run?: number
          programs?: NonNullable<Json>
          runs?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_engine_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: true
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_links: {
        Row: {
          active: boolean
          blurb: string
          campaign: string
          clicks: number
          created_at: string
          destination_override: string | null
          id: string
          label: string
          partner_id: string | null
          program_id: string
          show_on_bio: boolean
          slug: string
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          blurb?: string
          campaign?: string
          clicks?: number
          created_at?: string
          destination_override?: string | null
          id?: string
          label: string
          partner_id?: string | null
          program_id: string
          show_on_bio?: boolean
          slug: string
          sort?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          blurb?: string
          campaign?: string
          clicks?: number
          created_at?: string
          destination_override?: string | null
          id?: string
          label?: string
          partner_id?: string | null
          program_id?: string
          show_on_bio?: boolean
          slug?: string
          sort?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_links_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_links_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "affiliate_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_programs: {
        Row: {
          category: string
          commission: string
          cookie_days: number
          created_at: string
          destination_url: string
          disclosure: string
          id: string
          name: string
          network: string
          notes: string
          partner_id: string | null
          payout_method: string
          status: string
          subid_param: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          commission?: string
          cookie_days?: number
          created_at?: string
          destination_url: string
          disclosure?: string
          id?: string
          name: string
          network?: string
          notes?: string
          partner_id?: string | null
          payout_method?: string
          status?: string
          subid_param?: string
          updated_at?: string
        }
        Update: {
          category?: string
          commission?: string
          cookie_days?: number
          created_at?: string
          destination_url?: string
          disclosure?: string
          id?: string
          name?: string
          network?: string
          notes?: string
          partner_id?: string | null
          payout_method?: string
          status?: string
          subid_param?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_programs_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_queue: {
        Row: {
          account_ref: string
          body: string
          channel_id: string | null
          content_id: string | null
          created_at: string
          error: string | null
          external_url: string | null
          format: string
          id: string
          link_id: string | null
          partner_id: string | null
          platform: string
          posted_at: string | null
          program_id: string | null
          scheduled_at: string
          status: string
          tracking_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_ref?: string
          body?: string
          channel_id?: string | null
          content_id?: string | null
          created_at?: string
          error?: string | null
          external_url?: string | null
          format?: string
          id?: string
          link_id?: string | null
          partner_id?: string | null
          platform?: string
          posted_at?: string | null
          program_id?: string | null
          scheduled_at?: string
          status?: string
          tracking_url?: string
          updated_at?: string
        }
        Update: {
          account_ref?: string
          body?: string
          channel_id?: string | null
          content_id?: string | null
          created_at?: string
          error?: string | null
          external_url?: string | null
          format?: string
          id?: string
          link_id?: string | null
          partner_id?: string | null
          platform?: string
          posted_at?: string | null
          program_id?: string | null
          scheduled_at?: string
          status?: string
          tracking_url?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_queue_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "social_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_queue_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_queue_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "affiliate_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_queue_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_queue_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "affiliate_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          partner_id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          partner_id: string
          role: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          partner_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_messages_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_business_keys: {
        Row: {
          ciphertext: string
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ciphertext: string
          provider: string
          updated_at?: string
        }
        Update: {
          ciphertext?: string
          provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_business_settings: {
        Row: {
          id: number
          image_provider: string
          mode: string
          text_model: string
          text_provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          image_provider?: string
          mode?: string
          text_model?: string
          text_provider?: string
          updated_at?: string
        }
        Update: {
          id?: number
          image_provider?: string
          mode?: string
          text_model?: string
          text_provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      app_user_connections: {
        Row: {
          connection_key_ciphertext: string
          connector_id: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connection_key_ciphertext: string
          connector_id: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connection_key_ciphertext?: string
          connector_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      awareness_settings: {
        Row: {
          auto_publish: boolean
          created_at: string
          enabled: boolean
          focus: string
          frequency_hours: number
          last_error: string | null
          last_run_at: string | null
          last_status: string | null
          media_mode: string
          notes: string
          partner_id: string
          platform: string
          runs: number
          style: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_publish?: boolean
          created_at?: string
          enabled?: boolean
          focus?: string
          frequency_hours?: number
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          media_mode?: string
          notes?: string
          partner_id: string
          platform?: string
          runs?: number
          style?: string
          updated_at?: string
        }
        Update: {
          auto_publish?: boolean
          created_at?: string
          enabled?: boolean
          focus?: string
          frequency_hours?: number
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          media_mode?: string
          notes?: string
          partner_id?: string
          platform?: string
          runs?: number
          style?: string
          updated_at?: string
        }
        Relationships: []
      }
      brand_profiles: {
        Row: {
          audience: string
          banned_words: string
          brand_name: string
          created_at: string
          default_cta: string
          description: string
          emoji_use: string
          handles: NonNullable<Json>
          hashtags: string
          id: string
          industry: string
          keywords: string
          language: string
          partner_id: string
          tagline: string
          tone: string
          updated_at: string
          value_props: string
          voice: string
          website: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          banned_words?: string
          brand_name?: string
          created_at?: string
          default_cta?: string
          description?: string
          emoji_use?: string
          handles?: NonNullable<Json>
          hashtags?: string
          id?: string
          industry?: string
          keywords?: string
          language?: string
          partner_id: string
          tagline?: string
          tone?: string
          updated_at?: string
          value_props?: string
          voice?: string
          website?: string
        }
        Update: {
          audience?: string
          banned_words?: string
          brand_name?: string
          created_at?: string
          default_cta?: string
          description?: string
          emoji_use?: string
          handles?: NonNullable<Json>
          hashtags?: string
          id?: string
          industry?: string
          keywords?: string
          language?: string
          partner_id?: string
          tagline?: string
          tone?: string
          updated_at?: string
          value_props?: string
          voice?: string
          website?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_profiles_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: true
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      business_expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string | null
          currency: string
          description: string
          id: string
          partner_id: string
          spent_on: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description: string
          id?: string
          partner_id: string
          spent_on?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string
          id?: string
          partner_id?: string
          spent_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_expenses_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      business_milestones: {
        Row: {
          category: string
          completed_at: string | null
          cost: number
          created_at: string
          currency: string
          detail: string | null
          due_date: string | null
          id: string
          provider: string | null
          sort: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          completed_at?: string | null
          cost?: number
          created_at?: string
          currency?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          provider?: string | null
          sort?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          completed_at?: string | null
          cost?: number
          created_at?: string
          currency?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          provider?: string | null
          sort?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      business_module_preferences: {
        Row: {
          enabled: boolean
          module_id: string
          partner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          module_id: string
          partner_id: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          module_id?: string
          partner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_module_preferences_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      business_products: {
        Row: {
          created_at: string
          currency: string
          id: string
          name: string
          partner_id: string
          price: number
          reorder_level: number
          sku: string | null
          stock: number
          unit_cost: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          name: string
          partner_id: string
          price?: number
          reorder_level?: number
          sku?: string | null
          stock?: number
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          name?: string
          partner_id?: string
          price?: number
          reorder_level?: number
          sku?: string | null
          stock?: number
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_products_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      business_profiles: {
        Row: {
          account: NonNullable<Json>
          business_type: string
          completed_steps: number[]
          created_at: string
          doc_analysis: string
          documents: NonNullable<Json>
          industry: string
          location: string
          partner_id: string
          plan_started_on: string | null
          stage: string
          steps: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account?: NonNullable<Json>
          business_type?: string
          completed_steps?: number[]
          created_at?: string
          doc_analysis?: string
          documents?: NonNullable<Json>
          industry?: string
          location?: string
          partner_id: string
          plan_started_on?: string | null
          stage?: string
          steps?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          account?: NonNullable<Json>
          business_type?: string
          completed_steps?: number[]
          created_at?: string
          doc_analysis?: string
          documents?: NonNullable<Json>
          industry?: string
          location?: string
          partner_id?: string
          plan_started_on?: string | null
          stage?: string
          steps?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_profiles_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: true
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      business_sales: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          customer_name: string | null
          customer_phone: string | null
          id: string
          item: string
          partner_id: string
          qty: number
          sold_on: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          item: string
          partner_id: string
          qty?: number
          sold_on?: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          item?: string
          partner_id?: string
          qty?: number
          sold_on?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_sales_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      business_tasks: {
        Row: {
          created_at: string
          detail: string | null
          done: boolean
          id: string
          module: string
          partner_id: string
          priority: string
          source: string
          title: string
          week: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          done?: boolean
          id?: string
          module?: string
          partner_id: string
          priority?: string
          source?: string
          title: string
          week?: number
        }
        Update: {
          created_at?: string
          detail?: string | null
          done?: boolean
          id?: string
          module?: string
          partner_id?: string
          priority?: string
          source?: string
          title?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_tasks_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      client_project_tasks: {
        Row: {
          assignee: string | null
          category: string
          created_at: string
          due_date: string | null
          id: string
          login_secret: string | null
          login_username: string | null
          notes: string | null
          partner_id: string
          priority: string
          review_note: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee?: string | null
          category?: string
          created_at?: string
          due_date?: string | null
          id?: string
          login_secret?: string | null
          login_username?: string | null
          notes?: string | null
          partner_id: string
          priority?: string
          review_note?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee?: string | null
          category?: string
          created_at?: string
          due_date?: string | null
          id?: string
          login_secret?: string | null
          login_username?: string | null
          notes?: string | null
          partner_id?: string
          priority?: string
          review_note?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_project_tasks_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      client_projects: {
        Row: {
          assets_link: string
          audience: string
          goals: string
          kpis: string
          notes: string
          partner_id: string
          stage: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assets_link?: string
          audience?: string
          goals?: string
          kpis?: string
          notes?: string
          partner_id: string
          stage?: string
          updated_at?: string
        }
        Update: {
          assets_link?: string
          audience?: string
          goals?: string
          kpis?: string
          notes?: string
          partner_id?: string
          stage?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_projects_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: true
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      client_team: {
        Row: {
          created_at: string
          email: string | null
          hours_paused: boolean
          id: string
          invited_at: string | null
          joined_at: string | null
          last_seen_at: string | null
          name: string
          partner_id: string | null
          role: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          hours_paused?: boolean
          id?: string
          invited_at?: string | null
          joined_at?: string | null
          last_seen_at?: string | null
          name: string
          partner_id?: string | null
          role?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          hours_paused?: boolean
          id?: string
          invited_at?: string | null
          joined_at?: string | null
          last_seen_at?: string | null
          name?: string
          partner_id?: string | null
          role?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_team_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      combo_items: {
        Row: {
          combo_id: string
          created_at: string
          id: string
          image_url: string | null
          name: string
          product_id: string | null
          qty: number
          suggested_unit_price: number
        }
        ComputedFields: never
        Insert: {
          combo_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          name: string
          product_id?: string | null
          qty?: number
          suggested_unit_price?: number
        }
        Update: {
          combo_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          name?: string
          product_id?: string | null
          qty?: number
          suggested_unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "combo_items_combo_id_fkey"
            columns: ["combo_id"]
            isOneToOne: false
            referencedRelation: "combos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "combo_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "supermarket_products"
            referencedColumns: ["id"]
          },
        ]
      }
      combo_orders: {
        Row: {
          amount: number
          buyer_email: string
          buyer_id: string
          buyer_name: string
          combo_id: string
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          payment_ref: string | null
          provider: string
          qty: number
          released: boolean
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          buyer_email: string
          buyer_id: string
          buyer_name?: string
          combo_id: string
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          payment_ref?: string | null
          provider?: string
          qty?: number
          released?: boolean
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          buyer_email?: string
          buyer_id?: string
          buyer_name?: string
          combo_id?: string
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          payment_ref?: string | null
          provider?: string
          qty?: number
          released?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "combo_orders_combo_id_fkey"
            columns: ["combo_id"]
            isOneToOne: false
            referencedRelation: "combos"
            referencedColumns: ["id"]
          },
        ]
      }
      combos: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          description: string
          id: string
          image_url: string | null
          kind: string
          name: string
          sort: number
          stock: number
          suggested_unit_price: number
          updated_at: string
          wholesale_price: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          currency?: string
          description?: string
          id?: string
          image_url?: string | null
          kind?: string
          name: string
          sort?: number
          stock?: number
          suggested_unit_price?: number
          updated_at?: string
          wholesale_price?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          description?: string
          id?: string
          image_url?: string | null
          kind?: string
          name?: string
          sort?: number
          stock?: number
          suggested_unit_price?: number
          updated_at?: string
          wholesale_price?: number
        }
        Relationships: []
      }
      contact_clicks: {
        Row: {
          channel: string
          created_at: string
          id: string
          referrer: string | null
          service_id: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          id?: string
          referrer?: string | null
          service_id?: string | null
          store_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          id?: string
          referrer?: string | null
          service_id?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_clicks_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "store_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_clicks_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "storefronts"
            referencedColumns: ["id"]
          },
        ]
      }
      content_credits: {
        Row: {
          created_at: string
          credits_balance: number
          free_allowance: number
          free_used: number
          partner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_balance?: number
          free_allowance?: number
          free_used?: number
          partner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          credits_balance?: number
          free_allowance?: number
          free_used?: number
          partner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_credits_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: true
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      content_events: {
        Row: {
          content_id: string
          created_at: string
          detail: NonNullable<Json>
          id: string
          level: string
          message: string
          stage: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          level?: string
          message: string
          stage: string
        }
        Update: {
          content_id?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          level?: string
          message?: string
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_events_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          approved_at: string | null
          automation_error: string | null
          automation_run_id: string | null
          automation_status: string
          body: string | null
          brief: string | null
          channel: string
          created_at: string
          dispatched_at: string | null
          format: string
          id: string
          owner: string | null
          partner_id: string | null
          published_at: string | null
          scheduled_for: string | null
          spec: NonNullable<Json>
          status: string
          tags: string[]
          title: string
          topic: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          automation_error?: string | null
          automation_run_id?: string | null
          automation_status?: string
          body?: string | null
          brief?: string | null
          channel?: string
          created_at?: string
          dispatched_at?: string | null
          format?: string
          id?: string
          owner?: string | null
          partner_id?: string | null
          published_at?: string | null
          scheduled_for?: string | null
          spec?: NonNullable<Json>
          status?: string
          tags?: string[]
          title: string
          topic?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          automation_error?: string | null
          automation_run_id?: string | null
          automation_status?: string
          body?: string | null
          brief?: string | null
          channel?: string
          created_at?: string
          dispatched_at?: string | null
          format?: string
          id?: string
          owner?: string | null
          partner_id?: string | null
          published_at?: string | null
          scheduled_for?: string | null
          spec?: NonNullable<Json>
          status?: string
          tags?: string[]
          title?: string
          topic?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_items_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_direction: {
        Row: {
          created_at: string
          direction: NonNullable<Json>
          id: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          direction?: NonNullable<Json>
          id?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: NonNullable<Json>
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      credit_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          partner_id: string
          reason: string
          ref: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          partner_id: string
          reason: string
          ref?: string | null
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          partner_id?: string
          reason?: string
          ref?: string | null
        }
        Relationships: []
      }
      credit_orders: {
        Row: {
          amount: number
          created_at: string
          credits: number
          currency: string
          id: string
          notes: string | null
          pack: string
          paid_at: string | null
          partner_id: string
          reference: string | null
          requested_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          credits: number
          currency?: string
          id?: string
          notes?: string | null
          pack: string
          paid_at?: string | null
          partner_id: string
          reference?: string | null
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          credits?: number
          currency?: string
          id?: string
          notes?: string | null
          pack?: string
          paid_at?: string | null
          partner_id?: string
          reference?: string | null
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_orders_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_purchases: {
        Row: {
          amount: number
          created_at: string
          credits: number
          currency: string
          id: string
          method: string
          note: string | null
          pack_id: string
          paid_at: string | null
          partner_id: string
          payment_ref: string | null
          requested_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          credits: number
          currency?: string
          id?: string
          method?: string
          note?: string | null
          pack_id: string
          paid_at?: string | null
          partner_id: string
          payment_ref?: string | null
          requested_by?: string | null
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          credits?: number
          currency?: string
          id?: string
          method?: string
          note?: string | null
          pack_id?: string
          paid_at?: string | null
          partner_id?: string
          payment_ref?: string | null
          requested_by?: string | null
          status?: string
        }
        Relationships: []
      }
      credit_wallets: {
        Row: {
          bought_balance: number
          partner_id: string
          plan_balance: number
          plan_month: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bought_balance?: number
          partner_id: string
          plan_balance?: number
          plan_month?: string | null
          updated_at?: string
        }
        Update: {
          bought_balance?: number
          partner_id?: string
          plan_balance?: number
          plan_month?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      email_campaigns: {
        Row: {
          audiences: string[]
          body_html: string
          brand: string
          brevo_campaign_id: number | null
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          name: string
          preheader: string
          recipients: number
          scheduled_at: string | null
          sender_email: string | null
          stats: Json | null
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audiences?: string[]
          body_html?: string
          brand: string
          brevo_campaign_id?: number | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          name: string
          preheader?: string
          recipients?: number
          scheduled_at?: string | null
          sender_email?: string | null
          stats?: Json | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          audiences?: string[]
          body_html?: string
          brand?: string
          brevo_campaign_id?: number | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          name?: string
          preheader?: string
          recipients?: number
          scheduled_at?: string | null
          sender_email?: string | null
          stats?: Json | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_contacts: {
        Row: {
          brand: string
          created_at: string
          email: string
          id: string
          name: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          brand: string
          created_at?: string
          email: string
          id?: string
          name?: string | null
          source: string
        }
        Update: {
          brand?: string
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          source?: string
        }
        Relationships: []
      }
      engine_access: {
        Row: {
          activated_at: string | null
          auth_user_id: string | null
          contact_name: string | null
          created_at: string
          email: string
          id: string
          invited_at: string | null
          notes: string | null
          partner_id: string
          role: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          auth_user_id?: string | null
          contact_name?: string | null
          created_at?: string
          email: string
          id?: string
          invited_at?: string | null
          notes?: string | null
          partner_id: string
          role?: string
          status?: string
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          auth_user_id?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_at?: string | null
          notes?: string | null
          partner_id?: string
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "engine_access_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      engine_access_passwords: {
        Row: {
          access_id: string | null
          created_at: string
          email: string
          id: string
          issued_by: string | null
          label: string
          partner_id: string
          password: string
        }
        ComputedFields: never
        Insert: {
          access_id?: string | null
          created_at?: string
          email: string
          id?: string
          issued_by?: string | null
          label?: string
          partner_id: string
          password: string
        }
        Update: {
          access_id?: string | null
          created_at?: string
          email?: string
          id?: string
          issued_by?: string | null
          label?: string
          partner_id?: string
          password?: string
        }
        Relationships: [
          {
            foreignKeyName: "engine_access_passwords_access_id_fkey"
            columns: ["access_id"]
            isOneToOne: false
            referencedRelation: "engine_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "engine_access_passwords_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      engine_events: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          id: string
          lead_id: string | null
          level: string
          message: string
          partner_id: string | null
          stage: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          lead_id?: string | null
          level?: string
          message?: string
          partner_id?: string | null
          stage?: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          lead_id?: string | null
          level?: string
          message?: string
          partner_id?: string | null
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "engine_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "engine_events_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      engine_settings: {
        Row: {
          created_at: string
          id: string
          messaging: NonNullable<Json>
          routing: NonNullable<Json>
          thresholds: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          messaging?: NonNullable<Json>
          routing?: NonNullable<Json>
          thresholds?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          messaging?: NonNullable<Json>
          routing?: NonNullable<Json>
          thresholds?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      gumtree_listings: {
        Row: {
          created_at: string
          currency: string
          id: string
          notes: string
          price: number | null
          status: string
          title: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          notes?: string
          price?: number | null
          status?: string
          title: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          notes?: string
          price?: number | null
          status?: string
          title?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      home_style_automation_queue: {
        Row: {
          attempt_count: number
          completed_at: string | null
          content_id: string | null
          created_at: string
          cycle: number
          id: string
          last_error: string | null
          partner_id: string | null
          product_id: string
          product_revision: string
          started_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          completed_at?: string | null
          content_id?: string | null
          created_at?: string
          cycle?: number
          id?: string
          last_error?: string | null
          partner_id?: string | null
          product_id: string
          product_revision: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          completed_at?: string | null
          content_id?: string | null
          created_at?: string
          cycle?: number
          id?: string
          last_error?: string | null
          partner_id?: string | null
          product_id?: string
          product_revision?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "home_style_automation_queue_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "home_style_automation_queue_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "home_style_automation_queue_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "supermarket_products"
            referencedColumns: ["id"]
          },
        ]
      }
      home_style_automation_settings: {
        Row: {
          created_at: string
          cycle: number
          enabled: boolean
          frequency_hours: number
          generate_flyer: boolean
          id: boolean
          last_error: string | null
          last_run_at: string | null
          last_status: string | null
          lease_expires_at: string | null
          lease_token: string | null
          notes: string
          partner_id: string | null
          paused_reason: string | null
          platform: string
          runs: number
          style: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle?: number
          enabled?: boolean
          frequency_hours?: number
          generate_flyer?: boolean
          id?: boolean
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          lease_expires_at?: string | null
          lease_token?: string | null
          notes?: string
          partner_id?: string | null
          paused_reason?: string | null
          platform?: string
          runs?: number
          style?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cycle?: number
          enabled?: boolean
          frequency_hours?: number
          generate_flyer?: boolean
          id?: boolean
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          lease_expires_at?: string | null
          lease_token?: string | null
          notes?: string
          partner_id?: string | null
          paused_reason?: string | null
          platform?: string
          runs?: number
          style?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "home_style_automation_settings_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_addon_purchases: {
        Row: {
          active_until: string | null
          addon: string
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          id: string
          paid_at: string | null
          partner_id: string
          reference: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          active_until?: string | null
          addon: string
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          paid_at?: string | null
          partner_id: string
          reference?: string | null
          status?: string
        }
        Update: {
          active_until?: string | null
          addon?: string
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          paid_at?: string | null
          partner_id?: string
          reference?: string | null
          status?: string
        }
        Relationships: []
      }
      hr_agencies: {
        Row: {
          active: boolean
          auto_screen_ai: boolean
          auto_screen_system: boolean
          brand_color: string | null
          brand_logo: string | null
          brand_name: string | null
          brand_tagline: string | null
          created_at: string
          created_by: string | null
          free_access: boolean
          owner_user_id: string
          partner_id: string
          screening_rules: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          auto_screen_ai?: boolean
          auto_screen_system?: boolean
          brand_color?: string | null
          brand_logo?: string | null
          brand_name?: string | null
          brand_tagline?: string | null
          created_at?: string
          created_by?: string | null
          free_access?: boolean
          owner_user_id: string
          partner_id: string
          screening_rules?: string | null
        }
        Update: {
          active?: boolean
          auto_screen_ai?: boolean
          auto_screen_system?: boolean
          brand_color?: string | null
          brand_logo?: string | null
          brand_name?: string | null
          brand_tagline?: string | null
          created_at?: string
          created_by?: string | null
          free_access?: boolean
          owner_user_id?: string
          partner_id?: string
          screening_rules?: string | null
        }
        Relationships: []
      }
      hr_documents: {
        Row: {
          category: string
          created_at: string
          entity: string
          id: string
          mime_type: string
          name: string
          partner_id: string
          path: string
          record_id: string
          size_bytes: number
          updated_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          entity: string
          id?: string
          mime_type: string
          name: string
          partner_id: string
          path: string
          record_id: string
          size_bytes: number
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          category?: string
          created_at?: string
          entity?: string
          id?: string
          mime_type?: string
          name?: string
          partner_id?: string
          path?: string
          record_id?: string
          size_bytes?: number
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_documents_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_hiring_events: {
        Row: {
          candidate_id: string
          client_id: string | null
          created_at: string
          created_by: string
          id: string
          kind: string
          location: string | null
          member_id: string | null
          notes: string | null
          outcome: string
          partner_id: string
          preparation: string
          scheduled_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          client_id?: string | null
          created_at?: string
          created_by: string
          id?: string
          kind: string
          location?: string | null
          member_id?: string | null
          notes?: string | null
          outcome?: string
          partner_id: string
          preparation?: string
          scheduled_at: string
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          client_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          location?: string | null
          member_id?: string | null
          notes?: string | null
          outcome?: string
          partner_id?: string
          preparation?: string
          scheduled_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_hiring_events_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "recruit_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_hiring_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "recruit_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_hiring_events_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "hr_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_hiring_events_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_candidate_contacts: {
        Row: {
          candidate_id: string
          contacted_at: string
          created_at: string
          created_by: string
          id: string
          method: string
          notes: string
          outcome: string
          partner_id: string
        }
        Insert: {
          candidate_id: string
          contacted_at?: string
          created_at?: string
          created_by: string
          id?: string
          method: string
          notes?: string
          outcome: string
          partner_id: string
        }
        Update: {
          candidate_id?: string
          contacted_at?: string
          created_at?: string
          created_by?: string
          id?: string
          method?: string
          notes?: string
          outcome?: string
          partner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_candidate_contacts_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "recruit_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_candidate_contacts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_candidate_forms: {
        Row: {
          answers: Json | null
          candidate_id: string
          created_at: string
          created_by: string
          description: string
          fields: Json
          hiring_event_id: string
          id: string
          is_open: boolean
          partner_id: string
          submitted_at: string | null
          title: string
          token: string
        }
        Insert: {
          answers?: Json | null
          candidate_id: string
          created_at?: string
          created_by: string
          description?: string
          fields: Json
          hiring_event_id: string
          id?: string
          is_open?: boolean
          partner_id: string
          submitted_at?: string | null
          title: string
          token: string
        }
        Update: {
          answers?: Json | null
          candidate_id?: string
          created_at?: string
          created_by?: string
          description?: string
          fields?: Json
          hiring_event_id?: string
          id?: string
          is_open?: boolean
          partner_id?: string
          submitted_at?: string | null
          title?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_candidate_forms_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "recruit_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_candidate_forms_hiring_event_id_fkey"
            columns: ["hiring_event_id"]
            isOneToOne: false
            referencedRelation: "hr_hiring_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_candidate_forms_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_members: {
        Row: {
          active: boolean
          created_at: string
          email: string
          employee_id: string | null
          features: string[] | null
          id: string
          name: string
          partner_id: string
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          employee_id?: string | null
          features?: string[] | null
          id?: string
          name: string
          partner_id: string
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          employee_id?: string | null
          features?: string[] | null
          id?: string
          name?: string
          partner_id?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_members_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "recruit_employees"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_plan_payments: {
        Row: {
          active_until: string | null
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          id: string
          method: string
          note: string | null
          paid_at: string | null
          partner_id: string
          reference: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_until?: string | null
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          method?: string
          note?: string | null
          paid_at?: string | null
          partner_id: string
          reference?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          active_until?: string | null
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          method?: string
          note?: string | null
          paid_at?: string | null
          partner_id?: string
          reference?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_plan_payments_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "hr_agencies"
            referencedColumns: ["partner_id"]
          },
        ]
      }
      hr_salary_fees: {
        Row: {
          agreement: string
          amount: number | null
          collection_months: number
          created_at: string
          created_by: string
          employee_id: string
          id: string
          notes: string | null
          paid: number
          partner_id: string
          percentage: number
          period: string
          salary: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreement: string
          amount?: never
          collection_months?: number
          created_at?: string
          created_by: string
          employee_id: string
          id?: string
          notes?: string | null
          paid?: number
          partner_id: string
          percentage: number
          period: string
          salary: number
          updated_at?: string
        }
        Update: {
          agreement?: string
          amount?: never
          collection_months?: number
          created_at?: string
          created_by?: string
          employee_id?: string
          id?: string
          notes?: string | null
          paid?: number
          partner_id?: string
          percentage?: number
          period?: string
          salary?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_salary_fees_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "recruit_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_salary_fees_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_screening_guides: {
        Row: {
          created_at: string
          id: string
          mime_type: string
          name: string
          partner_id: string
          path: string
          size_bytes: number
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mime_type: string
          name: string
          partner_id: string
          path: string
          size_bytes: number
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string
          name?: string
          partner_id?: string
          path?: string
          size_bytes?: number
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      hr_shortlist_decisions: {
        Row: {
          candidate_id: string
          created_at: string
          decision: string
          id: string
          note: string | null
          partner_id: string
          shortlist_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          decision: string
          id?: string
          note?: string | null
          partner_id: string
          shortlist_id: string
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          decision?: string
          id?: string
          note?: string | null
          partner_id?: string
          shortlist_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_shortlist_decisions_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "recruit_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_shortlist_decisions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_shortlist_decisions_shortlist_id_fkey"
            columns: ["shortlist_id"]
            isOneToOne: false
            referencedRelation: "hr_shortlists"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_shortlists: {
        Row: {
          candidate_ids: string[]
          client_id: string | null
          created_at: string
          created_by: string
          customer_slug: string | null
          expires_at: string
          id: string
          job_id: string | null
          note: string | null
          partner_id: string
          title: string
          token: string
        }
        ComputedFields: never
        Insert: {
          candidate_ids: string[]
          client_id?: string | null
          created_at?: string
          created_by: string
          customer_slug?: string | null
          expires_at: string
          id?: string
          job_id?: string | null
          note?: string | null
          partner_id: string
          title: string
          token: string
        }
        Update: {
          candidate_ids?: string[]
          client_id?: string | null
          created_at?: string
          created_by?: string
          customer_slug?: string | null
          expires_at?: string
          id?: string
          job_id?: string | null
          note?: string | null
          partner_id?: string
          title?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_shortlists_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "recruit_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_shortlists_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruit_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_shortlists_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_tasks: {
        Row: {
          approved_at: string | null
          client_id: string | null
          created_at: string
          due_date: string | null
          entity_id: string | null
          entity_type: string
          id: string
          instructions: string | null
          member_id: string
          partner_id: string
          preset: string | null
          priority: string
          progress_at: string | null
          progress_note: string | null
          record_label: string | null
          review_note: string | null
          started_at: string | null
          status: string
          submission_link: string | null
          submission_note: string | null
          submitted_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          client_id?: string | null
          created_at?: string
          due_date?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          instructions?: string | null
          member_id: string
          partner_id: string
          preset?: string | null
          priority?: string
          progress_at?: string | null
          progress_note?: string | null
          record_label?: string | null
          review_note?: string | null
          started_at?: string | null
          status?: string
          submission_link?: string | null
          submission_note?: string | null
          submitted_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          client_id?: string | null
          created_at?: string
          due_date?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          instructions?: string | null
          member_id?: string
          partner_id?: string
          preset?: string | null
          priority?: string
          progress_at?: string | null
          progress_note?: string | null
          record_label?: string | null
          review_note?: string | null
          started_at?: string | null
          status?: string
          submission_link?: string | null
          submission_note?: string | null
          submitted_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "recruit_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_tasks_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "hr_members"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_credentials: {
        Row: {
          created_at: string
          credentials: NonNullable<Json>
          id: string
          kind: string
          partner_id: string | null
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credentials?: NonNullable<Json>
          id?: string
          kind: string
          partner_id?: string | null
          provider: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          credentials?: NonNullable<Json>
          id?: string
          kind?: string
          partner_id?: string | null
          provider?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_credentials_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          id: string
          kind: string
          label: string
          last_error: string | null
          partner_id: string | null
          provider: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          kind: string
          label?: string
          last_error?: string | null
          partner_id?: string | null
          provider: string
          status?: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          kind?: string
          label?: string
          last_error?: string | null
          partner_id?: string | null
          provider?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      knl_ads: {
        Row: {
          active: boolean
          created_at: string
          id: string
          image_url: string
          label: string
          link_url: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          image_url: string
          label?: string
          link_url?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          image_url?: string
          label?: string
          link_url?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          channel: string
          company: string | null
          contact_name: string | null
          created_at: string
          delivered_at: string | null
          email: string | null
          id: string
          listing_id: string | null
          owner_user_id: string | null
          partner_id: string | null
          payload: NonNullable<Json>
          phone: string | null
          reasoning: NonNullable<Json>
          routed_to: string | null
          score: number
          source: string | null
          status: string
          store_id: string | null
          tier: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          company?: string | null
          contact_name?: string | null
          created_at?: string
          delivered_at?: string | null
          email?: string | null
          id?: string
          listing_id?: string | null
          owner_user_id?: string | null
          partner_id?: string | null
          payload?: NonNullable<Json>
          phone?: string | null
          reasoning?: NonNullable<Json>
          routed_to?: string | null
          score?: number
          source?: string | null
          status?: string
          store_id?: string | null
          tier?: number
          updated_at?: string
        }
        Update: {
          channel?: string
          company?: string | null
          contact_name?: string | null
          created_at?: string
          delivered_at?: string | null
          email?: string | null
          id?: string
          listing_id?: string | null
          owner_user_id?: string | null
          partner_id?: string | null
          payload?: NonNullable<Json>
          phone?: string | null
          reasoning?: NonNullable<Json>
          routed_to?: string | null
          score?: number
          source?: string | null
          status?: string
          store_id?: string | null
          tier?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      manager_reports: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          report_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          report_date: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          report_date?: string
        }
        Relationships: []
      }
      meta_ad_requests: {
        Row: {
          age_max: number
          age_min: number
          budget_ghs: number
          country: string
          created_at: string
          created_by: string
          description: string
          destination: string
          draft_id: string | null
          duration_days: number
          headline: string
          id: string
          image_url: string
          listing_id: string | null
          message: string
          notes: string
          partner_id: string
          product_title: string
          status: string
          store_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_max?: number
          age_min?: number
          budget_ghs: number
          country?: string
          created_at?: string
          created_by: string
          description?: string
          destination: string
          draft_id?: string | null
          duration_days: number
          headline: string
          id?: string
          image_url: string
          listing_id?: string | null
          message: string
          notes?: string
          partner_id: string
          product_title: string
          status?: string
          store_name: string
          updated_at?: string
        }
        Update: {
          age_max?: number
          age_min?: number
          budget_ghs?: number
          country?: string
          created_at?: string
          created_by?: string
          description?: string
          destination?: string
          draft_id?: string | null
          duration_days?: number
          headline?: string
          id?: string
          image_url?: string
          listing_id?: string | null
          message?: string
          notes?: string
          partner_id?: string
          product_title?: string
          status?: string
          store_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_ad_requests_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "meta_ads_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_ad_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "store_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_ad_requests_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_ads_drafts: {
        Row: {
          brief: NonNullable<Json>
          created_at: string
          created_by: string
          id: string
          last_error: string | null
          remote_ids: NonNullable<Json>
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brief?: NonNullable<Json>
          created_at?: string
          created_by: string
          id?: string
          last_error?: string | null
          remote_ids?: NonNullable<Json>
          state?: string
          updated_at?: string
        }
        Update: {
          brief?: NonNullable<Json>
          created_at?: string
          created_by?: string
          id?: string
          last_error?: string | null
          remote_ids?: NonNullable<Json>
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      meta_ads_report_cache: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string
          response: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          expires_at: string
          response: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string
          response?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      meta_platform_settings: {
        Row: {
          app_id: string
          app_secret: string
          created_at: string
          facebook_page_id: string
          id: string
          instagram_user_id: string
          long_lived_token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_id?: string
          app_secret?: string
          created_at?: string
          facebook_page_id?: string
          id?: string
          instagram_user_id?: string
          long_lived_token?: string
          updated_at?: string
        }
        Update: {
          app_id?: string
          app_secret?: string
          created_at?: string
          facebook_page_id?: string
          id?: string
          instagram_user_id?: string
          long_lived_token?: string
          updated_at?: string
        }
        Relationships: []
      }
      module_requests: {
        Row: {
          created_at: string
          id: string
          module_id: string
          note: string | null
          partner_id: string
          requested_by: string | null
          reviewed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          module_id: string
          note?: string | null
          partner_id: string
          requested_by?: string | null
          reviewed_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          module_id?: string
          note?: string | null
          partner_id?: string
          requested_by?: string | null
          reviewed_at?: string | null
          status?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      onboarding_tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          detail: string | null
          due_date: string | null
          id: string
          partner_id: string
          phase: string
          sort: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          partner_id: string
          phase?: string
          sort?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          partner_id?: string
          phase?: string
          sort?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_tasks_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      os_brand_characters: {
        Row: {
          created_at: string
          description: string
          id: string
          image_url: string | null
          name: string
          partner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          name: string
          partner_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          name?: string
          partner_id?: string
        }
        Relationships: []
      }
      os_content: {
        Row: {
          background: string
          caption: string | null
          character_id: string | null
          content_type: string
          created_at: string
          error: string | null
          id: string
          image_url: string | null
          kind: string
          length: string
          message: string
          partner_id: string
          price: string
          product: string
          scheduled_for: string | null
          status: string
          style: string
          video_job: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          background?: string
          caption?: string | null
          character_id?: string | null
          content_type?: string
          created_at?: string
          error?: string | null
          id?: string
          image_url?: string | null
          kind?: string
          length?: string
          message?: string
          partner_id: string
          price?: string
          product?: string
          scheduled_for?: string | null
          status?: string
          style?: string
          video_job?: string | null
          video_url?: string | null
        }
        Update: {
          background?: string
          caption?: string | null
          character_id?: string | null
          content_type?: string
          created_at?: string
          error?: string | null
          id?: string
          image_url?: string | null
          kind?: string
          length?: string
          message?: string
          partner_id?: string
          price?: string
          product?: string
          scheduled_for?: string | null
          status?: string
          style?: string
          video_job?: string | null
          video_url?: string | null
        }
        Relationships: []
      }
      partner_revenue: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          partner_id: string
          period: string
          revenue: number
          settled: boolean
          settled_at: string | null
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          partner_id: string
          period: string
          revenue?: number
          settled?: boolean
          settled_at?: string | null
          source?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          partner_id?: string
          period?: string
          revenue?: number
          settled?: boolean
          settled_at?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_revenue_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          audit_months: number
          baseline_locked_at: string | null
          contact_email: string | null
          contact_name: string | null
          created_at: string
          currency: string
          deployment_cost: number
          equity_rate: number
          goals: string[]
          id: string
          is_internal: boolean
          management_mode: string
          monthly_infra_cost: number
          monthly_leads: string | null
          name: string
          notes: string | null
          onboarded_at: string | null
          onboarding_stage: string
          plan: string
          plan_price: number
          priorities: string[]
          sector: string | null
          slug: string
          status: string
          strike_baseline: number
          team_size: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          audit_months?: number
          baseline_locked_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          currency?: string
          deployment_cost?: number
          equity_rate?: number
          goals?: string[]
          id?: string
          is_internal?: boolean
          management_mode?: string
          monthly_infra_cost?: number
          monthly_leads?: string | null
          name: string
          notes?: string | null
          onboarded_at?: string | null
          onboarding_stage?: string
          plan?: string
          plan_price?: number
          priorities?: string[]
          sector?: string | null
          slug: string
          status?: string
          strike_baseline?: number
          team_size?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          audit_months?: number
          baseline_locked_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          currency?: string
          deployment_cost?: number
          equity_rate?: number
          goals?: string[]
          id?: string
          is_internal?: boolean
          management_mode?: string
          monthly_infra_cost?: number
          monthly_leads?: string | null
          name?: string
          notes?: string | null
          onboarded_at?: string | null
          onboarding_stage?: string
          plan?: string
          plan_price?: number
          priorities?: string[]
          sector?: string | null
          slug?: string
          status?: string
          strike_baseline?: number
          team_size?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      payment_schedules: {
        Row: {
          amount: number
          cadence: string
          created_at: string
          currency: string
          declared_at: string | null
          due_date: string | null
          id: string
          kind: string
          label: string
          method: string | null
          notes: string | null
          paid_at: string | null
          partner_id: string
          period: string | null
          reference: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          cadence?: string
          created_at?: string
          currency?: string
          declared_at?: string | null
          due_date?: string | null
          id?: string
          kind?: string
          label?: string
          method?: string | null
          notes?: string | null
          paid_at?: string | null
          partner_id: string
          period?: string | null
          reference?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          cadence?: string
          created_at?: string
          currency?: string
          declared_at?: string | null
          due_date?: string | null
          id?: string
          kind?: string
          label?: string
          method?: string | null
          notes?: string | null
          paid_at?: string | null
          partner_id?: string
          period?: string | null
          reference?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_schedules_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_api_settings: {
        Row: {
          access_token: string
          client_id: string
          client_secret: string
          platform: string
          refresh_token: string
          target_ref: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          client_id?: string
          client_secret?: string
          platform: string
          refresh_token?: string
          target_ref?: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          client_id?: string
          client_secret?: string
          platform?: string
          refresh_token?: string
          target_ref?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_payment_keys: {
        Row: {
          provider: string
          publishable_key: string | null
          secret_ciphertext: string | null
          secret_last4: string | null
          updated_at: string
          verified_at: string | null
          webhook_ciphertext: string | null
          webhook_last4: string | null
        }
        ComputedFields: never
        Insert: {
          provider: string
          publishable_key?: string | null
          secret_ciphertext?: string | null
          secret_last4?: string | null
          updated_at?: string
          verified_at?: string | null
          webhook_ciphertext?: string | null
          webhook_last4?: string | null
        }
        Update: {
          provider?: string
          publishable_key?: string | null
          secret_ciphertext?: string | null
          secret_last4?: string | null
          updated_at?: string
          verified_at?: string | null
          webhook_ciphertext?: string | null
          webhook_last4?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          job_title: string | null
          partner_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          job_title?: string | null
          partner_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          job_title?: string | null
          partner_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      prospects: {
        Row: {
          business_line: string
          company: string | null
          contact_name: string | null
          country: string | null
          created_at: string
          email: string | null
          engagement_type: string
          id: string
          interest_plan: string
          lead_id: string | null
          next_action: string | null
          next_action_at: string | null
          notes: string | null
          owner: string | null
          partner_id: string | null
          phone: string | null
          sector: string | null
          service_interest: string | null
          source: string
          stage: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_line?: string
          company?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          engagement_type?: string
          id?: string
          interest_plan?: string
          lead_id?: string | null
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          owner?: string | null
          partner_id?: string | null
          phone?: string | null
          sector?: string | null
          service_interest?: string | null
          source?: string
          stage?: string
          updated_at?: string
        }
        Update: {
          business_line?: string
          company?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          engagement_type?: string
          id?: string
          interest_plan?: string
          lead_id?: string | null
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          owner?: string | null
          partner_id?: string | null
          phone?: string | null
          sector?: string | null
          service_interest?: string | null
          source?: string
          stage?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospects_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospects_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      public_reels: {
        Row: {
          business_name: string
          caption: string
          created_at: string
          id: string
          partner_id: string | null
          reviewed_at: string | null
          sort_order: number
          source_content_id: string | null
          status: string
          submitted_by: string | null
          thumbnail_url: string | null
          title: string
          video_url: string
        }
        ComputedFields: never
        Insert: {
          business_name?: string
          caption?: string
          created_at?: string
          id?: string
          partner_id?: string | null
          reviewed_at?: string | null
          sort_order?: number
          source_content_id?: string | null
          status?: string
          submitted_by?: string | null
          thumbnail_url?: string | null
          title?: string
          video_url: string
        }
        Update: {
          business_name?: string
          caption?: string
          created_at?: string
          id?: string
          partner_id?: string | null
          reviewed_at?: string | null
          sort_order?: number
          source_content_id?: string | null
          status?: string
          submitted_by?: string | null
          thumbnail_url?: string | null
          title?: string
          video_url?: string
        }
        Relationships: []
      }
      recruit_application_updates: {
        Row: {
          candidate_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          expires_at: string
          id: string
          instructions: string
          partner_id: string
          previous_answers: Json | null
          requested_fields: Json
          response_id: string
          status: string
          submitted_answers: Json | null
          token_hash: string
        }
        Insert: {
          candidate_id: string
          completed_at?: string | null
          created_at?: string
          created_by: string
          expires_at?: string
          id?: string
          instructions: string
          partner_id: string
          previous_answers?: Json | null
          requested_fields: Json
          response_id: string
          status?: string
          submitted_answers?: Json | null
          token_hash: string
        }
        Update: {
          candidate_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          instructions?: string
          partner_id?: string
          previous_answers?: Json | null
          requested_fields?: Json
          response_id?: string
          status?: string
          submitted_answers?: Json | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruit_application_updates_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "recruit_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_application_updates_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_application_updates_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "recruit_form_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_candidates: {
        Row: {
          accommodation: string | null
          age: number | null
          ai_action: string | null
          ai_reason: string | null
          ai_score: number | null
          ai_screened_at: string | null
          children: number | null
          created_at: string
          email: string | null
          experience: string | null
          hometown: string | null
          id: string
          job_category: string | null
          job_id: string | null
          marital_status: string | null
          name: string
          notes: string | null
          partner_id: string
          phone: string | null
          preferred_location: string | null
          response_id: string | null
          skills: string | null
          source: string | null
          stage: string
          updated_at: string
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          accommodation?: string | null
          age?: number | null
          ai_action?: string | null
          ai_reason?: string | null
          ai_score?: number | null
          ai_screened_at?: string | null
          children?: number | null
          created_at?: string
          email?: string | null
          experience?: string | null
          hometown?: string | null
          id?: string
          job_category?: string | null
          job_id?: string | null
          marital_status?: string | null
          name: string
          notes?: string | null
          partner_id: string
          phone?: string | null
          preferred_location?: string | null
          response_id?: string | null
          skills?: string | null
          source?: string | null
          stage?: string
          updated_at?: string
          years_experience?: number | null
        }
        Update: {
          accommodation?: string | null
          age?: number | null
          ai_action?: string | null
          ai_reason?: string | null
          ai_score?: number | null
          ai_screened_at?: string | null
          children?: number | null
          created_at?: string
          email?: string | null
          experience?: string | null
          hometown?: string | null
          id?: string
          job_category?: string | null
          job_id?: string | null
          marital_status?: string | null
          name?: string
          notes?: string | null
          partner_id?: string
          phone?: string | null
          preferred_location?: string | null
          response_id?: string | null
          skills?: string | null
          source?: string | null
          stage?: string
          updated_at?: string
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "recruit_candidates_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruit_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_candidates_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "recruit_form_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_clients: {
        Row: {
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          industry: string | null
          location: string | null
          name: string
          notes: string | null
          partner_id: string
          phone: string | null
          requirements: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          industry?: string | null
          location?: string | null
          name: string
          notes?: string | null
          partner_id: string
          phone?: string | null
          requirements?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          industry?: string | null
          location?: string | null
          name?: string
          notes?: string | null
          partner_id?: string
          phone?: string | null
          requirements?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      recruit_employees: {
        Row: {
          bill_rate: number | null
          candidate_id: string | null
          client_id: string | null
          created_at: string
          email: string | null
          end_date: string | null
          id: string
          job_id: string | null
          name: string
          notes: string | null
          partner_id: string
          pay_rate: number | null
          phone: string | null
          role: string | null
          start_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bill_rate?: number | null
          candidate_id?: string | null
          client_id?: string | null
          created_at?: string
          email?: string | null
          end_date?: string | null
          id?: string
          job_id?: string | null
          name: string
          notes?: string | null
          partner_id: string
          pay_rate?: number | null
          phone?: string | null
          role?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          bill_rate?: number | null
          candidate_id?: string | null
          client_id?: string | null
          created_at?: string
          email?: string | null
          end_date?: string | null
          id?: string
          job_id?: string | null
          name?: string
          notes?: string | null
          partner_id?: string
          pay_rate?: number | null
          phone?: string | null
          role?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruit_employees_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "recruit_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_employees_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "recruit_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_employees_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruit_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_form_responses: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          form_id: string
          id: string
          partner_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          form_id: string
          id?: string
          partner_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          form_id?: string
          id?: string
          partner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruit_form_responses_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "recruit_forms"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_forms: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          fields: NonNullable<Json>
          id: string
          job_id: string | null
          kind: string
          partner_id: string
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          fields?: NonNullable<Json>
          id?: string
          job_id?: string | null
          kind?: string
          partner_id: string
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          fields?: NonNullable<Json>
          id?: string
          job_id?: string | null
          kind?: string
          partner_id?: string
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruit_forms_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "recruit_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_jobs: {
        Row: {
          category: string | null
          client_id: string | null
          created_at: string
          description: string | null
          id: string
          job_type: string
          location: string | null
          openings: number
          partner_id: string
          salary: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          client_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          job_type?: string
          location?: string | null
          openings?: number
          partner_id: string
          salary?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          client_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          job_type?: string
          location?: string | null
          openings?: number
          partner_id?: string
          salary?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruit_jobs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "recruit_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_comment_rate_limits: {
        Row: {
          fingerprint: string
          submissions: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          fingerprint: string
          submissions?: number
          window_start?: string
        }
        Update: {
          fingerprint?: string
          submissions?: number
          window_start?: string
        }
        Relationships: []
      }
      reel_comments: {
        Row: {
          author_name: string
          body: string
          created_at: string
          id: string
          reel_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          body: string
          created_at?: string
          id?: string
          reel_id: string
          user_id: string
        }
        Update: {
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          reel_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_comments_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "public_reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_guest_likes: {
        Row: {
          created_at: string
          reel_id: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reel_id: string
          visitor_id: string
        }
        Update: {
          created_at?: string
          reel_id?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_guest_likes_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "public_reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_likes: {
        Row: {
          created_at: string
          reel_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reel_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          reel_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_likes_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "public_reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_profile_followers: {
        Row: {
          created_at: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          visitor_id: string
        }
        Update: {
          created_at?: string
          visitor_id?: string
        }
        Relationships: []
      }
      reseller_inventory: {
        Row: {
          combo_id: string | null
          created_at: string
          currency: string
          description: string
          id: string
          image_url: string | null
          listing_id: string | null
          name: string
          order_id: string | null
          owner_id: string
          product_id: string | null
          qty_listed: number
          qty_sold: number
          qty_total: number
          suggested_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          combo_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          id?: string
          image_url?: string | null
          listing_id?: string | null
          name: string
          order_id?: string | null
          owner_id: string
          product_id?: string | null
          qty_listed?: number
          qty_sold?: number
          qty_total?: number
          suggested_price?: number
          updated_at?: string
        }
        Update: {
          combo_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          id?: string
          image_url?: string | null
          listing_id?: string | null
          name?: string
          order_id?: string | null
          owner_id?: string
          product_id?: string | null
          qty_listed?: number
          qty_sold?: number
          qty_total?: number
          suggested_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reseller_inventory_combo_id_fkey"
            columns: ["combo_id"]
            isOneToOne: false
            referencedRelation: "combos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reseller_inventory_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "store_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reseller_inventory_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "combo_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reseller_inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "supermarket_products"
            referencedColumns: ["id"]
          },
        ]
      }
      seller_applications: {
        Row: {
          about: string
          business_name: string
          category: string
          city: string | null
          created_at: string
          decline_reason: string | null
          document_url: string | null
          email: string
          full_name: string
          id: string
          industry: string
          phone: string
          region: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          store_id: string | null
          store_plan: string
          updated_at: string
          user_id: string | null
          wants_store: boolean
        }
        ComputedFields: never
        Insert: {
          about?: string
          business_name: string
          category?: string
          city?: string | null
          created_at?: string
          decline_reason?: string | null
          document_url?: string | null
          email: string
          full_name: string
          id?: string
          industry?: string
          phone: string
          region: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          store_id?: string | null
          store_plan?: string
          updated_at?: string
          user_id?: string | null
          wants_store?: boolean
        }
        Update: {
          about?: string
          business_name?: string
          category?: string
          city?: string | null
          created_at?: string
          decline_reason?: string | null
          document_url?: string | null
          email?: string
          full_name?: string
          id?: string
          industry?: string
          phone?: string
          region?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          store_id?: string | null
          store_plan?: string
          updated_at?: string
          user_id?: string | null
          wants_store?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "seller_applications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "storefronts"
            referencedColumns: ["id"]
          },
        ]
      }
      service_engagements: {
        Row: {
          billing_model: string
          client_name: string
          contact_email: string | null
          contact_name: string | null
          contract_value: number
          created_at: string
          currency: string
          end_date: string | null
          id: string
          notes: string | null
          owner: string | null
          prospect_id: string | null
          recurring_amount: number
          service: string
          start_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_model?: string
          client_name: string
          contact_email?: string | null
          contact_name?: string | null
          contract_value?: number
          created_at?: string
          currency?: string
          end_date?: string | null
          id?: string
          notes?: string | null
          owner?: string | null
          prospect_id?: string | null
          recurring_amount?: number
          service?: string
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          billing_model?: string
          client_name?: string
          contact_email?: string | null
          contact_name?: string | null
          contract_value?: number
          created_at?: string
          currency?: string
          end_date?: string | null
          id?: string
          notes?: string | null
          owner?: string | null
          prospect_id?: string | null
          recurring_amount?: number
          service?: string
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_engagements_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      service_payments: {
        Row: {
          amount: number
          created_at: string
          due_date: string | null
          engagement_id: string
          id: string
          label: string
          notes: string | null
          paid: boolean
          paid_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          due_date?: string | null
          engagement_id: string
          id?: string
          label?: string
          notes?: string | null
          paid?: boolean
          paid_at?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string | null
          engagement_id?: string
          id?: string
          label?: string
          notes?: string | null
          paid?: boolean
          paid_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_payments_engagement_id_fkey"
            columns: ["engagement_id"]
            isOneToOne: false
            referencedRelation: "service_engagements"
            referencedColumns: ["id"]
          },
        ]
      }
      service_requests: {
        Row: {
          budget: number
          created_at: string
          currency: string
          details: string | null
          engagement_id: string | null
          id: string
          notes: string | null
          partner_id: string | null
          requester_email: string | null
          requester_name: string | null
          service: string
          status: string
          title: string
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          budget?: number
          created_at?: string
          currency?: string
          details?: string | null
          engagement_id?: string | null
          id?: string
          notes?: string | null
          partner_id?: string | null
          requester_email?: string | null
          requester_name?: string | null
          service?: string
          status?: string
          title: string
          updated_at?: string
          urgency?: string
        }
        Update: {
          budget?: number
          created_at?: string
          currency?: string
          details?: string | null
          engagement_id?: string | null
          id?: string
          notes?: string | null
          partner_id?: string | null
          requester_email?: string | null
          requester_name?: string | null
          service?: string
          status?: string
          title?: string
          updated_at?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_engagement_id_fkey"
            columns: ["engagement_id"]
            isOneToOne: false
            referencedRelation: "service_engagements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      social_channel_secrets: {
        Row: {
          channel_id: string
          created_at: string
          credentials: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          credentials?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          credentials?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_channel_secrets_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "social_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      social_channels: {
        Row: {
          account_label: string
          connected_via: string
          created_at: string
          created_by: string | null
          handle: string | null
          id: string
          last_error: string | null
          last_published_at: string | null
          partner_id: string
          platform: string
          publish_mode: string
          status: string
          target_ref: string | null
          token_expires_at: string | null
          updated_at: string
          webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          account_label: string
          connected_via?: string
          created_at?: string
          created_by?: string | null
          handle?: string | null
          id?: string
          last_error?: string | null
          last_published_at?: string | null
          partner_id: string
          platform: string
          publish_mode?: string
          status?: string
          target_ref?: string | null
          token_expires_at?: string | null
          updated_at?: string
          webhook_url?: string | null
        }
        Update: {
          account_label?: string
          connected_via?: string
          created_at?: string
          created_by?: string | null
          handle?: string | null
          id?: string
          last_error?: string | null
          last_published_at?: string | null
          partner_id?: string
          platform?: string
          publish_mode?: string
          status?: string
          target_ref?: string | null
          token_expires_at?: string | null
          updated_at?: string
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_channels_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      social_oauth_states: {
        Row: {
          code_verifier: string | null
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          partner_id: string
          platform: string
          redirect_uri: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_verifier?: string | null
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          partner_id: string
          platform: string
          redirect_uri: string
          state: string
          user_id: string
        }
        Update: {
          code_verifier?: string | null
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          partner_id?: string
          platform?: string
          redirect_uri?: string
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      social_publications: {
        Row: {
          channel_id: string | null
          content_id: string
          created_at: string
          error: string | null
          external_url: string | null
          id: string
          partner_id: string
          platform: string
          status: string
        }
        ComputedFields: never
        Insert: {
          channel_id?: string | null
          content_id: string
          created_at?: string
          error?: string | null
          external_url?: string | null
          id?: string
          partner_id: string
          platform: string
          status?: string
        }
        Update: {
          channel_id?: string | null
          content_id?: string
          created_at?: string
          error?: string | null
          external_url?: string | null
          id?: string
          partner_id?: string
          platform?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_publications_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "social_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_publications_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_publications_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      social_sequence_items: {
        Row: {
          caption: string
          content_id: string | null
          created_at: string
          error: string | null
          file_name: string
          id: string
          media_kind: string
          media_url: string
          planned_at: string
          position: number
          result: Json | null
          sequence_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          caption: string
          content_id?: string | null
          created_at?: string
          error?: string | null
          file_name: string
          id?: string
          media_kind: string
          media_url: string
          planned_at: string
          position: number
          result?: Json | null
          sequence_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          caption?: string
          content_id?: string | null
          created_at?: string
          error?: string | null
          file_name?: string
          id?: string
          media_kind?: string
          media_url?: string
          planned_at?: string
          position?: number
          result?: Json | null
          sequence_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_sequence_items_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "social_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      social_sequence_runner: {
        Row: {
          created_at: string
          endpoint: string
          id: boolean
          last_run_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint: string
          id?: boolean
          last_run_at?: string | null
          token?: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          id?: boolean
          last_run_at?: string | null
          token?: string
        }
        Relationships: []
      }
      social_sequences: {
        Row: {
          channel_ids: string[]
          created_at: string
          created_by: string
          id: string
          name: string
          partner_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_ids: string[]
          created_at?: string
          created_by: string
          id?: string
          name: string
          partner_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          channel_ids?: string[]
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          partner_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_sequences_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      store_automation: {
        Row: {
          admin_paused: boolean
          auto_post: boolean
          colors: string
          created_at: string
          cursor: number
          image_brief_enabled: boolean
          image_cap: number
          image_cta: string
          image_cta_enabled: boolean
          image_custom_prompt: string
          image_custom_prompt_enabled: boolean
          image_enabled: boolean
          image_headline: string
          image_headline_enabled: boolean
          image_hours: number
          image_limit: number
          image_offer: string
          image_offer_enabled: boolean
          image_people: string
          image_people_enabled: boolean
          image_scene: string
          image_scene_enabled: boolean
          image_used: number
          last_error: string | null
          last_image_at: string | null
          last_status: string | null
          last_text_at: string | null
          last_video_at: string | null
          notes: string
          period: string
          post_channel_ids: string[]
          ref_end: string
          ref_middle: string
          ref_start: string
          storefront_id: string
          style: string
          text_cap: number
          text_enabled: boolean
          text_hours: number
          text_limit: number
          text_used: number
          updated_at: string
          video_cap: number
          video_enabled: boolean
          video_hours: number
          video_limit: number
          video_used: number
        }
        ComputedFields: never
        Insert: {
          admin_paused?: boolean
          auto_post?: boolean
          colors?: string
          created_at?: string
          cursor?: number
          image_brief_enabled?: boolean
          image_cap?: number
          image_cta?: string
          image_cta_enabled?: boolean
          image_custom_prompt?: string
          image_custom_prompt_enabled?: boolean
          image_enabled?: boolean
          image_headline?: string
          image_headline_enabled?: boolean
          image_hours?: number
          image_limit?: number
          image_offer?: string
          image_offer_enabled?: boolean
          image_people?: string
          image_people_enabled?: boolean
          image_scene?: string
          image_scene_enabled?: boolean
          image_used?: number
          last_error?: string | null
          last_image_at?: string | null
          last_status?: string | null
          last_text_at?: string | null
          last_video_at?: string | null
          notes?: string
          period?: string
          post_channel_ids?: string[]
          ref_end?: string
          ref_middle?: string
          ref_start?: string
          storefront_id: string
          style?: string
          text_cap?: number
          text_enabled?: boolean
          text_hours?: number
          text_limit?: number
          text_used?: number
          updated_at?: string
          video_cap?: number
          video_enabled?: boolean
          video_hours?: number
          video_limit?: number
          video_used?: number
        }
        Update: {
          admin_paused?: boolean
          auto_post?: boolean
          colors?: string
          created_at?: string
          cursor?: number
          image_brief_enabled?: boolean
          image_cap?: number
          image_cta?: string
          image_cta_enabled?: boolean
          image_custom_prompt?: string
          image_custom_prompt_enabled?: boolean
          image_enabled?: boolean
          image_headline?: string
          image_headline_enabled?: boolean
          image_hours?: number
          image_limit?: number
          image_offer?: string
          image_offer_enabled?: boolean
          image_people?: string
          image_people_enabled?: boolean
          image_scene?: string
          image_scene_enabled?: boolean
          image_used?: number
          last_error?: string | null
          last_image_at?: string | null
          last_status?: string | null
          last_text_at?: string | null
          last_video_at?: string | null
          notes?: string
          period?: string
          post_channel_ids?: string[]
          ref_end?: string
          ref_middle?: string
          ref_start?: string
          storefront_id?: string
          style?: string
          text_cap?: number
          text_enabled?: boolean
          text_hours?: number
          text_limit?: number
          text_used?: number
          updated_at?: string
          video_cap?: number
          video_enabled?: boolean
          video_hours?: number
          video_limit?: number
          video_used?: number
        }
        Relationships: [
          {
            foreignKeyName: "store_automation_storefront_id_fkey"
            columns: ["storefront_id"]
            isOneToOne: true
            referencedRelation: "storefronts"
            referencedColumns: ["id"]
          },
        ]
      }
      store_automation_outputs: {
        Row: {
          body: string | null
          created_at: string
          error: string | null
          id: string
          job_id: string | null
          kind: string
          listing_id: string | null
          listing_title: string
          media_url: string | null
          post_result: string | null
          status: string
          storefront_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          error?: string | null
          id?: string
          job_id?: string | null
          kind: string
          listing_id?: string | null
          listing_title?: string
          media_url?: string | null
          post_result?: string | null
          status?: string
          storefront_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          error?: string | null
          id?: string
          job_id?: string | null
          kind?: string
          listing_id?: string | null
          listing_title?: string
          media_url?: string | null
          post_result?: string | null
          status?: string
          storefront_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_automation_outputs_storefront_id_fkey"
            columns: ["storefront_id"]
            isOneToOne: false
            referencedRelation: "storefronts"
            referencedColumns: ["id"]
          },
        ]
      }
      store_reviews: {
        Row: {
          body: string
          created_at: string
          customer_name: string
          id: string
          published: boolean
          rating: number
          service_id: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          customer_name: string
          id?: string
          published?: boolean
          rating: number
          service_id?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          customer_name?: string
          id?: string
          published?: boolean
          rating?: number
          service_id?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_reviews_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "store_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_reviews_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "storefronts"
            referencedColumns: ["id"]
          },
        ]
      }
      store_services: {
        Row: {
          active: boolean
          available_today: boolean
          category: string | null
          colours: string[]
          condition: string | null
          created_at: string
          currency: string
          delivery_time: string | null
          description: string | null
          id: string
          image_url: string | null
          images: string[]
          kind: string
          made_to_order: boolean
          price: number
          sizes: string[]
          sort: number
          stock: number | null
          store_id: string
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          available_today?: boolean
          category?: string | null
          colours?: string[]
          condition?: string | null
          created_at?: string
          currency?: string
          delivery_time?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          images?: string[]
          kind?: string
          made_to_order?: boolean
          price?: number
          sizes?: string[]
          sort?: number
          stock?: number | null
          store_id: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          available_today?: boolean
          category?: string | null
          colours?: string[]
          condition?: string | null
          created_at?: string
          currency?: string
          delivery_time?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          images?: string[]
          kind?: string
          made_to_order?: boolean
          price?: number
          sizes?: string[]
          sort?: number
          stock?: number | null
          store_id?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_services_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "storefronts"
            referencedColumns: ["id"]
          },
        ]
      }
      storefronts: {
        Row: {
          accent: string
          avatar_url: string | null
          background_url: string | null
          bio: string | null
          brand_color: string
          business_type: string | null
          card_style: string
          created_at: string
          display_name: string
          font_style: string
          google_script_url: string | null
          handle: string
          id: string
          light_mode: boolean
          location: string | null
          mall_category: string | null
          music_autoplay: boolean
          music_url: string | null
          notify_rule: string
          opening_hours: string | null
          published: boolean
          sheet_url: string | null
          tagline: string | null
          updated_at: string
          user_id: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          accent?: string
          avatar_url?: string | null
          background_url?: string | null
          bio?: string | null
          brand_color?: string
          business_type?: string | null
          card_style?: string
          created_at?: string
          display_name: string
          font_style?: string
          google_script_url?: string | null
          handle: string
          id?: string
          light_mode?: boolean
          location?: string | null
          mall_category?: string | null
          music_autoplay?: boolean
          music_url?: string | null
          notify_rule?: string
          opening_hours?: string | null
          published?: boolean
          sheet_url?: string | null
          tagline?: string | null
          updated_at?: string
          user_id: string
          whatsapp_number?: string | null
        }
        Update: {
          accent?: string
          avatar_url?: string | null
          background_url?: string | null
          bio?: string | null
          brand_color?: string
          business_type?: string | null
          card_style?: string
          created_at?: string
          display_name?: string
          font_style?: string
          google_script_url?: string | null
          handle?: string
          id?: string
          light_mode?: boolean
          location?: string | null
          mall_category?: string | null
          music_autoplay?: boolean
          music_url?: string | null
          notify_rule?: string
          opening_hours?: string | null
          published?: boolean
          sheet_url?: string | null
          tagline?: string | null
          updated_at?: string
          user_id?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      studio_access_requests: {
        Row: {
          applicant_type: string | null
          audience_size: string | null
          business_type: string | null
          content_types: string | null
          created_at: string
          email: string
          experience: string | null
          id: string
          location: string | null
          name: string
          organization: string | null
          phone: string | null
          referral: string | null
          reviewed_at: string | null
          social_links: string | null
          status: string
          use_case: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_type?: string | null
          audience_size?: string | null
          business_type?: string | null
          content_types?: string | null
          created_at?: string
          email: string
          experience?: string | null
          id?: string
          location?: string | null
          name: string
          organization?: string | null
          phone?: string | null
          referral?: string | null
          reviewed_at?: string | null
          social_links?: string | null
          status?: string
          use_case?: string | null
        }
        Update: {
          applicant_type?: string | null
          audience_size?: string | null
          business_type?: string | null
          content_types?: string | null
          created_at?: string
          email?: string
          experience?: string | null
          id?: string
          location?: string | null
          name?: string
          organization?: string | null
          phone?: string | null
          referral?: string | null
          reviewed_at?: string | null
          social_links?: string | null
          status?: string
          use_case?: string | null
        }
        Relationships: []
      }
      studio_credit_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          reason: string
          ref: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          reason: string
          ref?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          reason?: string
          ref?: string | null
          user_id?: string
        }
        Relationships: []
      }
      studio_credit_purchases: {
        Row: {
          amount: number
          completed_at: string | null
          created_at: string
          credits: number
          currency: string
          email: string | null
          id: string
          method: string
          note: string | null
          pack_id: string
          provider_ref: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          completed_at?: string | null
          created_at?: string
          credits: number
          currency?: string
          email?: string | null
          id?: string
          method?: string
          note?: string | null
          pack_id: string
          provider_ref?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          completed_at?: string | null
          created_at?: string
          credits?: number
          currency?: string
          email?: string | null
          id?: string
          method?: string
          note?: string | null
          pack_id?: string
          provider_ref?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      studio_members: {
        Row: {
          created_at: string
          email: string
          invited_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          invited_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          invited_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      studio_preferences: {
        Row: {
          image_provider: string
          text_provider: string
          updated_at: string
          user_id: string
          video_provider: string
        }
        ComputedFields: never
        Insert: {
          image_provider?: string
          text_provider?: string
          updated_at?: string
          user_id: string
          video_provider?: string
        }
        Update: {
          image_provider?: string
          text_provider?: string
          updated_at?: string
          user_id?: string
          video_provider?: string
        }
        Relationships: []
      }
      studio_projects: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          owner_id: string
          target_minutes: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          owner_id: string
          target_minutes?: number
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          owner_id?: string
          target_minutes?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      studio_provider_keys: {
        Row: {
          ciphertext: string
          last4: string
          owner_id: string
          provider: string
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          ciphertext: string
          last4: string
          owner_id: string
          provider: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          ciphertext?: string
          last4?: string
          owner_id?: string
          provider?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      studio_usage: {
        Row: {
          created_at: string
          detail: string | null
          id: string
          kind: string
          owner_id: string
          provider: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          id?: string
          kind: string
          owner_id: string
          provider: string
          status: string
        }
        Update: {
          created_at?: string
          detail?: string | null
          id?: string
          kind?: string
          owner_id?: string
          provider?: string
          status?: string
        }
        Relationships: []
      }
      studio_wallets: {
        Row: {
          balance: number
          pass_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          pass_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          pass_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      supermarket_orders: {
        Row: {
          address: string | null
          created_at: string
          currency: string
          customer_name: string
          delivery_photo_url: string | null
          email: string
          id: string
          items: NonNullable<Json>
          note: string | null
          phone: string | null
          rider_name: string | null
          rider_phone: string | null
          status: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          currency?: string
          customer_name: string
          delivery_photo_url?: string | null
          email: string
          id?: string
          items?: NonNullable<Json>
          note?: string | null
          phone?: string | null
          rider_name?: string | null
          rider_phone?: string | null
          status?: string
          total?: number
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          currency?: string
          customer_name?: string
          delivery_photo_url?: string | null
          email?: string
          id?: string
          items?: NonNullable<Json>
          note?: string | null
          phone?: string | null
          rider_name?: string | null
          rider_phone?: string | null
          status?: string
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      supermarket_products: {
        Row: {
          active: boolean
          aisle: string
          brand: string | null
          created_at: string
          currency: string
          description: string | null
          featured: boolean
          giveaway_product_id: string | null
          id: string
          image_url: string | null
          name: string
          price: number
          sort: number
          stock: number
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          aisle?: string
          brand?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          featured?: boolean
          giveaway_product_id?: string | null
          id?: string
          image_url?: string | null
          name: string
          price?: number
          sort?: number
          stock?: number
          unit?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          aisle?: string
          brand?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          featured?: boolean
          giveaway_product_id?: string | null
          id?: string
          image_url?: string | null
          name?: string
          price?: number
          sort?: number
          stock?: number
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supermarket_products_giveaway_product_id_fkey"
            columns: ["giveaway_product_id"]
            isOneToOne: false
            referencedRelation: "supermarket_products"
            referencedColumns: ["id"]
          },
        ]
      }
      team_pay_hours: {
        Row: {
          amount_ghs: number | null
          created_at: string
          hours: number
          id: string
          reason: string
          recorded_by: string
          updated_at: string
          user_id: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          amount_ghs?: number | null
          created_at?: string
          hours?: number
          id?: string
          reason: string
          recorded_by: string
          updated_at?: string
          user_id: string
          work_date: string
        }
        Update: {
          amount_ghs?: number | null
          created_at?: string
          hours?: number
          id?: string
          reason?: string
          recorded_by?: string
          updated_at?: string
          user_id?: string
          work_date?: string
        }
        Relationships: []
      }
      team_payouts: {
        Row: {
          amount_ghs: number
          created_at: string
          hours: number
          id: string
          method: string
          note: string | null
          paid_at: string
          payment_destination: Json | null
          period_end: string
          period_start: string
          reference: string | null
          user_id: string
          worker_name: string
        }
        ComputedFields: never
        Insert: {
          amount_ghs?: number
          created_at?: string
          hours?: number
          id?: string
          method?: string
          note?: string | null
          paid_at?: string
          payment_destination?: Json | null
          period_end: string
          period_start: string
          reference?: string | null
          user_id: string
          worker_name?: string
        }
        Update: {
          amount_ghs?: number
          created_at?: string
          hours?: number
          id?: string
          method?: string
          note?: string | null
          paid_at?: string
          payment_destination?: Json | null
          period_end?: string
          period_start?: string
          reference?: string | null
          user_id?: string
          worker_name?: string
        }
        Relationships: []
      }
      team_shifts: {
        Row: {
          active_seconds: number
          created_at: string
          ended_at: string | null
          id: string
          idle_alerted_at: string | null
          last_active_at: string
          started_at: string
          stopped_by_admin: boolean
          user_id: string
          work_date: string
          worker_name: string
        }
        ComputedFields: never
        Insert: {
          active_seconds?: number
          created_at?: string
          ended_at?: string | null
          id?: string
          idle_alerted_at?: string | null
          last_active_at?: string
          started_at?: string
          stopped_by_admin?: boolean
          user_id: string
          work_date?: string
          worker_name: string
        }
        Update: {
          active_seconds?: number
          created_at?: string
          ended_at?: string | null
          id?: string
          idle_alerted_at?: string | null
          last_active_at?: string
          started_at?: string
          stopped_by_admin?: boolean
          user_id?: string
          work_date?: string
          worker_name?: string
        }
        Relationships: []
      }
      team_task_activity: {
        Row: {
          action: string
          actor_name: string
          created_at: string
          detail: string | null
          id: string
          partner_id: string
          task_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_name: string
          created_at?: string
          detail?: string | null
          id?: string
          partner_id: string
          task_id?: string | null
        }
        Update: {
          action?: string
          actor_name?: string
          created_at?: string
          detail?: string | null
          id?: string
          partner_id?: string
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_task_activity_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_task_activity_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "client_project_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      team_task_files: {
        Row: {
          created_at: string
          file_name: string | null
          id: string
          is_admin: boolean
          kind: string
          link_url: string | null
          mime_type: string | null
          note: string | null
          partner_id: string
          storage_path: string | null
          task_id: string
          uploaded_by_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name?: string | null
          id?: string
          is_admin?: boolean
          kind?: string
          link_url?: string | null
          mime_type?: string | null
          note?: string | null
          partner_id: string
          storage_path?: string | null
          task_id: string
          uploaded_by_name: string
        }
        Update: {
          created_at?: string
          file_name?: string | null
          id?: string
          is_admin?: boolean
          kind?: string
          link_url?: string | null
          mime_type?: string | null
          note?: string | null
          partner_id?: string
          storage_path?: string | null
          task_id?: string
          uploaded_by_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_task_files_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_task_files_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "client_project_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tiktok_publish_jobs: {
        Row: {
          created_at: string
          detail: string | null
          id: string
          partner_id: string
          publish_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          id?: string
          partner_id: string
          publish_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: string | null
          id?: string
          partner_id?: string
          publish_id?: string
          status?: string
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
        Relationships: []
      }
      user_social_credentials: {
        Row: {
          access_token: string
          created_at: string
          expires_at: string | null
          id: string
          partner_id: string | null
          platform_account_id: string
          profile_name: string
          provider: string
          refresh_token: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          partner_id?: string | null
          platform_account_id?: string
          profile_name?: string
          provider: string
          refresh_token?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          partner_id?: string | null
          platform_account_id?: string
          profile_name?: string
          provider?: string
          refresh_token?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_social_credentials_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_calls: {
        Row: {
          contact_name: string
          created_at: string
          created_by: string
          id: string
          notes: string | null
          partner_id: string | null
          phone: string
          purpose: string
          status: string
          summary: string | null
          updated_at: string
          vapi_call_id: string | null
        }
        ComputedFields: never
        Insert: {
          contact_name: string
          created_at?: string
          created_by: string
          id?: string
          notes?: string | null
          partner_id?: string | null
          phone: string
          purpose: string
          status?: string
          summary?: string | null
          updated_at?: string
          vapi_call_id?: string | null
        }
        Update: {
          contact_name?: string
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          partner_id?: string | null
          phone?: string
          purpose?: string
          status?: string
          summary?: string | null
          updated_at?: string
          vapi_call_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_calls_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist_signups: {
        Row: {
          company: string | null
          converted_to_prospect_id: string | null
          country: string
          created_at: string
          email: string
          id: string
          name: string | null
          notes: string | null
          phone: string | null
          plan_interest: string | null
          source_tag: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          converted_to_prospect_id?: string | null
          country?: string
          created_at?: string
          email: string
          id?: string
          name?: string | null
          notes?: string | null
          phone?: string | null
          plan_interest?: string | null
          source_tag?: string
          updated_at?: string
        }
        Update: {
          company?: string | null
          converted_to_prospect_id?: string | null
          country?: string
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          notes?: string | null
          phone?: string | null
          plan_interest?: string | null
          source_tag?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_signups_converted_to_prospect_id_fkey"
            columns: ["converted_to_prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          attempts: number
          created_at: string
          id: string
          last_error: string | null
          log: NonNullable<Json>
          max_attempts: number
          next_attempt_at: string
          payload: NonNullable<Json>
          platforms: string[]
          post_id: string | null
          results: NonNullable<Json>
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          log?: NonNullable<Json>
          max_attempts?: number
          next_attempt_at?: string
          payload?: NonNullable<Json>
          platforms?: string[]
          post_id?: string | null
          results?: NonNullable<Json>
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          log?: NonNullable<Json>
          max_attempts?: number
          next_attempt_at?: string
          payload?: NonNullable<Json>
          platforms?: string[]
          post_id?: string | null
          results?: NonNullable<Json>
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      worker_profiles: {
        Row: {
          account_name: string
          account_number: string
          availability: string
          bank_branch: string
          bank_name: string
          emergency_name: string
          emergency_phone: string
          full_name: string
          location: string
          payment_method: string
          phone: string
          skills: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string
          account_number?: string
          availability?: string
          bank_branch?: string
          bank_name?: string
          emergency_name?: string
          emergency_phone?: string
          full_name: string
          location: string
          payment_method: string
          phone: string
          skills?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_name?: string
          account_number?: string
          availability?: string
          bank_branch?: string
          bank_name?: string
          emergency_name?: string
          emergency_phone?: string
          full_name?: string
          location?: string
          payment_method?: string
          phone?: string
          skills?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_home_style_automation: {
        Args: { _lease_token: string }
        Returns: boolean
      }
      claim_social_sequence_item: {
        Args: { _due_only?: boolean; _partner: string; _sequence: string }
        Returns: {
          caption: string
          content_id: string | null
          created_at: string
          error: string | null
          file_name: string
          id: string
          media_kind: string
          media_url: string
          planned_at: string
          position: number
          result: Json | null
          sequence_id: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "social_sequence_items"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      credits_add: {
        Args: {
          _amount: number
          _partner: string
          _reason: string
          _ref: string
        }
        Returns: undefined
      }
      credits_complete_purchase: {
        Args: { _id: string; _ref: string }
        Returns: boolean
      }
      credits_refresh: {
        Args: { _partner: string }
        Returns: {
          bought_balance: number
          partner_id: string
          plan_balance: number
          plan_month: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "credit_wallets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      credits_spend: {
        Args: {
          _amount: number
          _partner: string
          _reason: string
          _ref: string
        }
        Returns: boolean
      }
      complete_recruit_application_update: {
        Args: { _answers: Json; _candidate_changes: Json; _token_hash: string }
        Returns: string
      }
      current_partner_id: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_studio_access: { Args: { _user_id: string }; Returns: boolean }
      is_linked_worker: { Args: { _user_id: string }; Returns: boolean }
      is_supermarket_manager: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      manager_daily_run: { Args: Record<PropertyKey, never>; Returns: string }
      issue_recruit_application_update: {
        Args: {
          _candidate_id: string
          _created_by: string
          _instructions: string
          _partner_id: string
          _requested_fields: Json
          _response_id: string
          _token_hash: string
        }
        Returns: string
      }
      notify_admins: {
        Args: { _body: string; _link: string; _title: string }
        Returns: undefined
      }
      notify_hr_owner: {
        Args: { _body: string; _link: string; _partner: string; _title: string }
        Returns: undefined
      }
      notify_partner: {
        Args: { _body: string; _link: string; _partner: string; _title: string }
        Returns: undefined
      }
      post_guest_reel_comment: {
        Args: {
          _body: string
          _fingerprint: string
          _name: string
          _reel: string
        }
        Returns: string
      }
      reel_engagement_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          comments: number
          likes: number
          reel_id: string
        }[]
      }
      reel_profile_follower_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      release_home_style_automation: {
        Args: { _lease_token: string }
        Returns: undefined
      }
      run_social_sequences: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      save_social_sequence: {
        Args: {
          _channels: string[]
          _items: Json
          _name: string
          _partner: string
          _user: string
        }
        Returns: string
      }
      set_guest_reel_like: {
        Args: { _liked: boolean; _reel: string; _visitor: string }
        Returns: undefined
      }
      studio_credits_add: {
        Args: { _amount: number; _reason: string; _ref: string; _user: string }
        Returns: undefined
      }
      studio_credits_complete_purchase: {
        Args: { _id: string; _ref: string }
        Returns: boolean
      }
      studio_credits_spend: {
        Args: { _amount: number; _reason: string; _ref: string; _user: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "partner_operator" | "partner_viewer"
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
      app_role: ["admin", "partner_operator", "partner_viewer"],
    },
  },
} as const
