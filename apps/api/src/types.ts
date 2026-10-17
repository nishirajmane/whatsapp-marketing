import type { TemplateComponent, VariableMapping } from './lib/templateParams.js';

export type MemberRole = 'owner' | 'admin' | 'agent';

export interface WorkspaceRow {
  id: string;
  opt_out_keywords: string[];
  opt_in_keywords: string[];
  opt_out_reply: string | null;
  opt_in_reply: string | null;
}

/** whatsapp_accounts without the encrypted token (what clients may see). */
export interface WhatsAppAccountRow {
  id: string;
  workspace_id: string;
  waba_id: string;
  phone_number_id: string;
  display_phone_number: string | null;
  verified_name: string | null;
  quality_rating: string | null;
  messaging_limit_tier: string | null;
  name_status: string | null;
  status: 'connected' | 'error' | 'disconnected';
  last_error: string | null;
  connected_at: string;
  updated_at: string;
}

export const ACCOUNT_PUBLIC_COLUMNS =
  'id, workspace_id, waba_id, phone_number_id, display_phone_number, verified_name, quality_rating, messaging_limit_tier, name_status, status, last_error, connected_at, updated_at';

export type OptInStatus = 'opted_in' | 'opted_out' | 'pending';

export interface ContactRow {
  id: string;
  workspace_id: string;
  phone: string;
  name: string | null;
  email: string | null;
  attributes: Record<string, unknown>;
  opt_in_status: OptInStatus;
  last_inbound_at: string | null;
}

export const CONTACT_COLUMNS = 'id, workspace_id, phone, name, email, attributes, opt_in_status, last_inbound_at';

export interface TemplateRow {
  id: string;
  workspace_id: string;
  meta_template_id: string | null;
  name: string;
  language: string;
  category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
  status: string;
  parameter_format: 'POSITIONAL' | 'NAMED';
  components: TemplateComponent[];
  rejected_reason: string | null;
  quality_score: string | null;
}

export interface TemplateSnapshot {
  name: string;
  language: string;
  category: string;
  parameter_format: 'POSITIONAL' | 'NAMED';
  components: TemplateComponent[];
}

export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'paused' | 'completed' | 'cancelled' | 'failed';

export interface CampaignRow {
  id: string;
  workspace_id: string;
  name: string;
  template_id: string | null;
  template_snapshot: TemplateSnapshot | null;
  status: CampaignStatus;
  audience: { type: 'all' | 'tags'; tag_ids: string[]; include_pending: boolean; exclude_messaged?: boolean };
  variables: VariableMapping;
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  total_recipients: number;
}

export interface RecipientRow {
  id: string;
  campaign_id: string;
  workspace_id: string;
  contact_id: string;
  phone: string;
  status: 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped';
  wa_message_id: string | null;
  attempts: number;
}

export interface MessageRow {
  id: string;
  workspace_id: string;
  conversation_id: string;
  contact_id: string;
  direction: 'inbound' | 'outbound';
  type: string;
  body: string | null;
  payload: Record<string, unknown>;
  wa_message_id: string | null;
  status: string;
  error_code: string | null;
  error_message: string | null;
  campaign_id: string | null;
  template_name: string | null;
  sent_by: string | null;
  created_at: string;
}

export interface AutomationRow {
  id: string;
  workspace_id: string;
  name: string;
  trigger_type: 'keyword' | 'welcome' | 'tag_added';
  keywords: string[];
  match_type: 'exact' | 'contains' | 'starts_with';
  response_type: 'text' | 'template';
  response_text: string | null;
  template_id: string | null;
  template_variables: VariableMapping;
  is_active: boolean;
  steps: unknown;
  cooldown_hours: number;
  business_hours: unknown;
  trigger_tag_id: string | null;
  run_count: number;
}
