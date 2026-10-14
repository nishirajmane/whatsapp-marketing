/**
 * Hand-written Supabase `Database` type (mirrors supabase/migrations/0001_init.sql)
 * so `supabase.from('contacts').select('id, name, tags(*)')` is fully typed.
 *
 * If you add a migration, update `types.ts` (rows) and the relationships here.
 * (Alternative: `npx supabase gen types typescript` — keep the row names.)
 */
import type {
  Automation,
  Campaign,
  CampaignRecipient,
  Contact,
  ContactTag,
  Conversation,
  DashboardStats,
  Json,
  MediaAsset,
  Message,
  Profile,
  Tag,
  Template,
  WebhookEvent,
  WhatsAppAccount,
  Workspace,
  WorkspaceMember,
} from './types'

type InsertOf<Row, Required extends keyof Row> = Partial<Row> & Pick<Row, Required>
type Rel<FK extends string, Cols extends string, Ref extends string, OneToOne extends boolean = false> = {
  foreignKeyName: FK
  columns: [Cols]
  isOneToOne: OneToOne
  referencedRelation: Ref
  referencedColumns: ['id']
}

type Table<Row, Insert, Relationships extends unknown[]> = {
  Row: Row
  Insert: Insert
  Update: Partial<Row>
  Relationships: Relationships
}

export type Database = {
  __InternalSupabase: { PostgrestVersion: '12' }
  public: {
    Tables: {
      workspaces: Table<Workspace, InsertOf<Workspace, 'name'>, []>
      workspace_members: Table<
        WorkspaceMember,
        InsertOf<WorkspaceMember, 'workspace_id' | 'user_id'>,
        [Rel<'workspace_members_workspace_id_fkey', 'workspace_id', 'workspaces'>]
      >
      profiles: Table<Profile, InsertOf<Profile, 'id'>, []>
      whatsapp_accounts: {
        Row: WhatsAppAccount
        // Writes go through the API only (no client grants).
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: [Rel<'whatsapp_accounts_workspace_id_fkey', 'workspace_id', 'workspaces', true>]
      }
      contacts: Table<
        Contact,
        InsertOf<Contact, 'workspace_id' | 'phone'>,
        [Rel<'contacts_workspace_id_fkey', 'workspace_id', 'workspaces'>]
      >
      tags: Table<Tag, InsertOf<Tag, 'workspace_id' | 'name'>, [Rel<'tags_workspace_id_fkey', 'workspace_id', 'workspaces'>]>
      contact_tags: Table<
        ContactTag,
        InsertOf<ContactTag, 'contact_id' | 'tag_id' | 'workspace_id'>,
        [
          Rel<'contact_tags_contact_id_fkey', 'contact_id', 'contacts'>,
          Rel<'contact_tags_tag_id_fkey', 'tag_id', 'tags'>,
          Rel<'contact_tags_workspace_id_fkey', 'workspace_id', 'workspaces'>,
        ]
      >
      templates: Table<
        Template,
        InsertOf<Template, 'workspace_id' | 'name'>,
        [Rel<'templates_workspace_id_fkey', 'workspace_id', 'workspaces'>]
      >
      campaigns: Table<
        Campaign,
        InsertOf<Campaign, 'workspace_id' | 'name'>,
        [
          Rel<'campaigns_workspace_id_fkey', 'workspace_id', 'workspaces'>,
          Rel<'campaigns_template_id_fkey', 'template_id', 'templates'>,
        ]
      >
      campaign_recipients: Table<
        CampaignRecipient,
        InsertOf<CampaignRecipient, 'campaign_id' | 'workspace_id' | 'contact_id' | 'phone'>,
        [
          Rel<'campaign_recipients_campaign_id_fkey', 'campaign_id', 'campaigns'>,
          Rel<'campaign_recipients_contact_id_fkey', 'contact_id', 'contacts'>,
          Rel<'campaign_recipients_workspace_id_fkey', 'workspace_id', 'workspaces'>,
        ]
      >
      conversations: Table<
        Conversation,
        InsertOf<Conversation, 'workspace_id' | 'contact_id'>,
        [
          Rel<'conversations_workspace_id_fkey', 'workspace_id', 'workspaces'>,
          Rel<'conversations_contact_id_fkey', 'contact_id', 'contacts', true>,
        ]
      >
      messages: Table<
        Message,
        InsertOf<Message, 'workspace_id' | 'conversation_id' | 'contact_id' | 'direction'>,
        [
          Rel<'messages_workspace_id_fkey', 'workspace_id', 'workspaces'>,
          Rel<'messages_conversation_id_fkey', 'conversation_id', 'conversations'>,
          Rel<'messages_contact_id_fkey', 'contact_id', 'contacts'>,
          Rel<'messages_campaign_id_fkey', 'campaign_id', 'campaigns'>,
        ]
      >
      automations: Table<
        Automation,
        InsertOf<Automation, 'workspace_id' | 'name'>,
        [
          Rel<'automations_workspace_id_fkey', 'workspace_id', 'workspaces'>,
          Rel<'automations_template_id_fkey', 'template_id', 'templates'>,
        ]
      >
      media_assets: Table<
        MediaAsset,
        InsertOf<MediaAsset, 'workspace_id' | 'kind' | 'name' | 'mime_type' | 'size_bytes' | 'storage_path' | 'public_url'>,
        [Rel<'media_assets_workspace_id_fkey', 'workspace_id', 'workspaces'>]
      >
      webhook_events: Table<
        WebhookEvent,
        InsertOf<WebhookEvent, 'payload'>,
        [Rel<'webhook_events_workspace_id_fkey', 'workspace_id', 'workspaces'>]
      >
    }
    Views: { [_ in never]: never }
    Functions: {
      is_workspace_member: { Args: { ws: string }; Returns: boolean }
      is_workspace_admin: { Args: { ws: string }; Returns: boolean }
      dashboard_stats: { Args: { p_workspace: string; p_days?: number }; Returns: DashboardStats }
      campaign_audience_count: { Args: { p_workspace: string; p_audience: Json }; Returns: number }
      audience_batch_preview: { Args: { p_workspace: string; p_audience: Json }; Returns: Json }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
