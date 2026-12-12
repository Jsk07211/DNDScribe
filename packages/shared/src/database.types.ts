
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "book_members": {
                  Row: {
                    "book_id": string,"character_name": string | null,"joined_at": string,"recording_consent": boolean,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id": string,"character_name"?: string | null,"joined_at"?: string,"recording_consent"?: boolean,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  Update: {
                    "book_id"?: string,"character_name"?: string | null,"joined_at"?: string,"recording_consent"?: boolean,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "book_members_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "book_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"books": {
                  Row: {
                    "cadence_days": number | null,"cover_url": string | null,"created_at": string,"created_by": string | null,"description": string | null,"discord_channel_id": string | null,"discord_guild_id": string | null,"id": string,"status": Database["public"]['Enums']["book_status"],"system": string | null,"timezone": string,"title": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "cadence_days"?: number | null,"cover_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discord_channel_id"?: string | null,"discord_guild_id"?: string | null,"id"?: string,"status"?: Database["public"]['Enums']["book_status"],"system"?: string | null,"timezone": string,"title": string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "cadence_days"?: number | null,"cover_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discord_channel_id"?: string | null,"discord_guild_id"?: string | null,"id"?: string,"status"?: Database["public"]['Enums']["book_status"],"system"?: string | null,"timezone"?: string,"title"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "books_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "book_id": string,"code": string,"created_at": string,"created_by": string | null,"expires_at": string | null,"max_uses": number | null,"revoked_at": string | null,"role": Database["public"]['Enums']["member_role"],"uses": number
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id": string,"code": string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"max_uses"?: number | null,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"uses"?: number
                  }
                  Update: {
                    "book_id"?: string,"code"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"max_uses"?: number | null,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"uses"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"discord_id": string,"id": string,"texts_enabled": boolean,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"discord_id": string,"id": string,"texts_enabled"?: boolean,"username": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"discord_id"?: string,"id"?: string,"texts_enabled"?: boolean,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invite":
{ Args: { "p_code": string }; Returns: string
                           },
"book_role":
{ Args: { "p_book_id": string }; Returns: Database["public"]['Enums']["member_role"]
                           },
"create_book":
{ Args: { "p_description"?: string,"p_system"?: string,"p_timezone"?: string,"p_title": string,"p_visibility"?: Database["public"]['Enums']["visibility"] }; Returns: {
              "cadence_days": number | null,
"cover_url": string | null,
"created_at": string,
"created_by": string | null,
"description": string | null,
"discord_channel_id": string | null,
"discord_guild_id": string | null,
"id": string,
"status": Database["public"]['Enums']["book_status"],
"system": string | null,
"timezone": string,
"title": string,
"visibility": Database["public"]['Enums']["visibility"]
            }
                          SetofOptions: {
        from: "*"
        to: "books"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_invite":
{ Args: { "p_book_id": string,"p_expires_at"?: string,"p_max_uses"?: number,"p_role"?: Database["public"]['Enums']["member_role"] }; Returns: {
              "book_id": string,
"code": string,
"created_at": string,
"created_by": string | null,
"expires_at": string | null,
"max_uses": number | null,
"revoked_at": string | null,
"role": Database["public"]['Enums']["member_role"],
"uses": number
            }
                          SetofOptions: {
        from: "*"
        to: "invites"
        isOneToOne: true
        isSetofReturn: false
      } },
"delete_book":
{ Args: { "p_book_id": string,"p_confirm_title": string }; Returns: undefined
                           },
"get_book":
{ Args: { "p_book_id": string }; Returns: {
              "cadence_days": number | null,
"cover_url": string | null,
"created_at": string,
"created_by": string | null,
"description": string | null,
"discord_channel_id": string | null,
"discord_guild_id": string | null,
"id": string,
"status": Database["public"]['Enums']["book_status"],
"system": string | null,
"timezone": string,
"title": string,
"visibility": Database["public"]['Enums']["visibility"]
            }[]
                          SetofOptions: {
        from: "*"
        to: "books"
        isOneToOne: false
        isSetofReturn: true
      } },
"leave_book":
{ Args: { "p_book_id": string }; Returns: undefined
                           },
"list_invites":
{ Args: { "p_book_id": string }; Returns: {
              "book_id": string,
"code": string,
"created_at": string,
"created_by": string | null,
"expires_at": string | null,
"max_uses": number | null,
"revoked_at": string | null,
"role": Database["public"]['Enums']["member_role"],
"uses": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "invites"
        isOneToOne: false
        isSetofReturn: true
      } },
"revoke_invite":
{ Args: { "p_code": string }; Returns: undefined
                           }
          }
          Enums: {
            "book_status": "ACTIVE"|"COMPLETED"|"HIATUS"|"ABANDONED","member_role": "DM"|"PLAYER"|"VIEWER","visibility": "PRIVATE"|"UNLISTED"|"PUBLIC"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "book_status": ["ACTIVE", "COMPLETED", "HIATUS", "ABANDONED"],"member_role": ["DM", "PLAYER", "VIEWER"],"visibility": ["PRIVATE", "UNLISTED", "PUBLIC"]
          }
        }
} as const
