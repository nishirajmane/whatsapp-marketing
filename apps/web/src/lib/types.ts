/**
 * Row types for every table in `supabase/migrations/0001_init.sql`
 * plus JSON shapes used across the app (PLAN.md §4).
 *
 * Timestamps are ISO strings (timestamptz → string).
 * Phone numbers are digits-only international, no '+' (e.g. "919876543210").
 */

export type UUID = string
export type ISODateString = string

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

// ───────────────────────── enums ─────────────────────────

export type WorkspaceRole = 'owner' | 'admin' | 'agent'
export type WhatsAppAccountStatus = 'connected' | 'error' | 'disconnected'
export type OptInStatus = 'opted_in' | 'opted_out' | 'pending'
export type ContactSource = 'manual' | 'import' | 'inbound' | 'api'
export type TemplateCategory = 'MARKETING' | 'UTILITY' | 'AUTHENTICATION'
/** Meta template statuses. Stored as free text; these are the known values. */
export type TemplateStatus =
  | 'APPROVED'
  | 'PENDING'
  | 'REJECTED'
  | 'PAUSED'
  | 'DISABLED'
  | 'IN_APPEAL'
  | 'PENDING_DELETION'
  | 'DELETED'
  | 'LIMIT_EXCEEDED'
export type TemplateParameterFormat = 'POSITIONAL' | 'NAMED'
export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'paused' | 'completed' | 'cancelled' | 'failed'
export type RecipientStatus = 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped'
export type ConversationStatus = 'open' | 'closed'
export type MessageDirection = 'inbound' | 'outbound'
export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'received'
export type AutomationTrigger = 'welcome' | 'keyword' | 'tag_added'
export type AutomationMatchType = 'exact' | 'contains' | 'starts_with'
export type AutomationResponseType = 'text' | 'template'
export type AutomationStepType = 'text' | 'template' | 'wait' | 'tag' | 'stop'
export type AutomationRunStatus = 'active' | 'completed' | 'cancelled' | 'failed'
/** Max steps per automation (API enforces the same limit). */
export const AUTOMATION_MAX_STEPS = 10
/** Tag colour names (tags.color). */
export type TagColor = 'emerald' | 'sky' | 'violet' | 'amber' | 'rose' | 'slate' | 'lime' | 'orange'

// ───────────────────────── JSON shapes ─────────────────────────

/** `campaigns.audience` — opted-out contacts are always excluded. */
export type Audience = {
  type: 'all' | 'tags'
  tag_ids: UUID[]
  include_pending: boolean
  /** skip contacts who already got a campaign message (default true) */
  exclude_messaged: boolean
}

export type VariableSource = 'field' | 'attribute' | 'static'
/** `field` keys */
export type ContactFieldKey = 'name' | 'phone' | 'email'

export type VariableBinding = {
  source: VariableSource
  /** field: name|phone|email · attribute: key in contacts.attributes · static: unused */
  key?: string
  /** static value */
  value?: string
  /** used when the resolved value is empty */
  fallback?: string
}

export type ButtonVariableBinding = {
  /** index of the button within the template's BUTTONS component */
  index: number
  source: VariableSource
  key?: string
  value?: string
  fallback?: string
}

export type HeaderMediaBinding = {
  type: 'image' | 'video' | 'document'
  url: string
  filename?: string
}

/** `campaigns.variables` / `automations.template_variables` (PLAN.md §4). */
export type VariableMapping = {
  /** One entry per body placeholder, in order of appearance. */
  body?: VariableBinding[]
  /** For a TEXT header containing a variable. */
  header?: VariableBinding[]
  headerMedia?: HeaderMediaBinding
  buttons?: ButtonVariableBinding[]
}

// Meta template components (as stored in templates.components)

export type TemplateHeaderFormat = 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LOCATION'

export type TemplateHeaderComponent = {
  type: 'HEADER'
  format: TemplateHeaderFormat
  text?: string
  example?: { header_text?: string[]; header_handle?: string[]; header_text_named_params?: { param_name: string; example: string }[] }
}
export type TemplateBodyComponent = {
  type: 'BODY'
  text: string
  example?: { body_text?: string[][]; body_text_named_params?: { param_name: string; example: string }[] }
  add_security_recommendation?: boolean
}
export type TemplateFooterComponent = {
  type: 'FOOTER'
  text?: string
  code_expiration_minutes?: number
}
export type TemplateButtonType =
  | 'QUICK_REPLY'
  | 'URL'
  | 'PHONE_NUMBER'
  | 'COPY_CODE'
  | 'OTP'
  | 'FLOW'
  | 'CATALOG'
  | 'MPM'
  | 'VOICE_CALL'
export type TemplateButton = {
  type: TemplateButtonType
  text?: string
  url?: string
  phone_number?: string
  example?: string[] | string
  otp_type?: string
}
export type TemplateButtonsComponent = {
  type: 'BUTTONS'
  buttons: TemplateButton[]
}
export type TemplateComponent =
  | TemplateHeaderComponent
  | TemplateBodyComponent
  | TemplateFooterComponent
  | TemplateButtonsComponent

// ───────────────────────── rows ─────────────────────────

/** `GET /api/plan` (snake_case, same shape as the `plan_usage` RPC). `null` limit = unlimited. */
export type PlanUsage = {
  plan: 'trial' | 'pro' | 'expired'
  messages_used: number
  messages_limit: number | null
  contacts_used: number
  contacts_limit: number | null
}

export type Workspace = {
  id: UUID
  name: string
  timezone: string
  opt_out_keywords: string[]
  opt_in_keywords: string[]
  opt_out_reply: string | null
  opt_in_reply: string | null
  created_at: ISODateString
  updated_at: ISODateString
}

export type WorkspaceMember = {
  workspace_id: UUID
  user_id: UUID
  role: WorkspaceRole
  created_at: ISODateString
}

export type Profile = {
  id: UUID
  email: string | null
  full_name: string | null
  avatar_url: string | null
  created_at: ISODateString
  updated_at: ISODateString
}

/**
 * Columns readable by clients. `access_token_encrypted` is NOT granted —
 * never `select('*')` on whatsapp_accounts; use `WHATSAPP_ACCOUNT_COLUMNS`.
 */
export type WhatsAppAccount = {
  id: UUID
  workspace_id: UUID
  waba_id: string
  phone_number_id: string
  display_phone_number: string | null
  verified_name: string | null
  /** GREEN | YELLOW | RED | UNKNOWN (Meta) */
  quality_rating: string | null
  /** e.g. TIER_1K, TIER_10K, TIER_100K, TIER_UNLIMITED */
  messaging_limit_tier: string | null
  name_status: string | null
  status: WhatsAppAccountStatus
  last_error: string | null
  connected_at: ISODateString
  updated_at: ISODateString
}

/** Explicit column list for `supabase.from('whatsapp_accounts').select(...)`. */
export const WHATSAPP_ACCOUNT_COLUMNS =
  'id, workspace_id, waba_id, phone_number_id, display_phone_number, verified_name, quality_rating, messaging_limit_tier, name_status, status, last_error, connected_at, updated_at' as const

export type Contact = {
  id: UUID
  workspace_id: UUID
  phone: string
  name: string | null
  email: string | null
  attributes: Record<string, Json>
  opt_in_status: OptInStatus
  opted_in_at: ISODateString | null
  opted_out_at: ISODateString | null
  source: ContactSource
  notes: string | null
  last_inbound_at: ISODateString | null
  last_message_at: ISODateString | null
  created_at: ISODateString
  updated_at: ISODateString
}

export type Tag = {
  id: UUID
  workspace_id: UUID
  name: string
  color: TagColor | (string & {})
  created_at: ISODateString
}

export type ContactTag = {
  contact_id: UUID
  tag_id: UUID
  workspace_id: UUID
  created_at: ISODateString
}

export type Template = {
  id: UUID
  workspace_id: UUID
  meta_template_id: string | null
  name: string
  language: string
  category: TemplateCategory
  status: TemplateStatus | (string & {})
  parameter_format: TemplateParameterFormat
  components: TemplateComponent[]
  rejected_reason: string | null
  quality_score: string | null
  synced_at: ISODateString | null
  created_at: ISODateString
  updated_at: ISODateString
}

/** `media_assets` — uploaded files (images for now). `meta_handle` is written by the API when Meta needs the file. */
export type MediaAsset = {
  id: UUID
  workspace_id: UUID
  kind: 'image' | 'video' | 'document'
  name: string
  mime_type: string
  size_bytes: number
  storage_path: string
  public_url: string
  meta_handle: string | null
  created_by: UUID | null
  created_at: ISODateString
}

export type Campaign = {
  id: UUID
  workspace_id: UUID
  name: string
  description: string | null
  template_id: UUID | null
  /** Copy of the template row at launch time. */
  template_snapshot: Pick<Template, 'name' | 'language' | 'category' | 'components' | 'parameter_format'> | null
  status: CampaignStatus
  audience: Audience
  variables: VariableMapping
  scheduled_at: ISODateString | null
  started_at: ISODateString | null
  completed_at: ISODateString | null
  total_recipients: number
  sent_count: number
  delivered_count: number
  read_count: number
  failed_count: number
  replied_count: number
  created_by: UUID | null
  created_at: ISODateString
  updated_at: ISODateString
}

export type CampaignRecipient = {
  id: UUID
  campaign_id: UUID
  workspace_id: UUID
  contact_id: UUID
  phone: string
  status: RecipientStatus
  wa_message_id: string | null
  error_code: string | null
  error_message: string | null
  attempts: number
  claimed_at: ISODateString | null
  sent_at: ISODateString | null
  delivered_at: ISODateString | null
  read_at: ISODateString | null
  failed_at: ISODateString | null
  replied_at: ISODateString | null
  created_at: ISODateString
}

export type Conversation = {
  id: UUID
  workspace_id: UUID
  contact_id: UUID
  status: ConversationStatus
  assigned_to: UUID | null
  unread_count: number
  last_message_at: ISODateString | null
  last_message_preview: string | null
  last_message_direction: MessageDirection | null
  created_at: ISODateString
  updated_at: ISODateString
}

export type Message = {
  id: UUID
  workspace_id: UUID
  conversation_id: UUID
  contact_id: UUID
  direction: MessageDirection
  /** text | image | video | audio | document | sticker | location | contacts | interactive | button | reaction | template | unsupported … */
  type: string
  body: string | null
  /** Raw Meta message / send payload (media ids, captions, template info …). */
  payload: Record<string, Json>
  wa_message_id: string | null
  status: MessageStatus
  error_code: string | null
  error_message: string | null
  campaign_id: UUID | null
  template_name: string | null
  sent_by: UUID | null
  created_at: ISODateString
  status_updated_at: ISODateString | null
}

/** One step of an automation flow (`automations.steps`), executed in order per contact. */
export type AutomationStep =
  | { type: 'text'; text: string }
  | { type: 'template'; template_id: UUID; variables: VariableMapping }
  | { type: 'wait'; minutes: number }
  | { type: 'tag'; tag_id: UUID; op: 'add' | 'remove' }
  | { type: 'stop' }

/** `automations.business_hours`: messages wait until the next open time (workspace timezone). Mon = 1 … Sun = 7. */
export type BusinessHours = {
  days: number[]
  /** HH:MM, 24h */
  start: string
  /** HH:MM, 24h */
  end: string
}

export type Automation = {
  id: UUID
  workspace_id: UUID
  name: string
  trigger_type: AutomationTrigger
  keywords: string[]
  match_type: AutomationMatchType
  /** Tag that starts the flow when `trigger_type` is `tag_added`. */
  trigger_tag_id: UUID | null
  steps: AutomationStep[]
  /** 0..720; a contact does not re-enter the flow within this window. */
  cooldown_hours: number
  business_hours: BusinessHours | null
  /** Legacy single-reply columns (superseded by `steps`). */
  response_type: AutomationResponseType
  response_text: string | null
  template_id: UUID | null
  template_variables: VariableMapping
  is_active: boolean
  priority: number
  run_count: number
  last_run_at: ISODateString | null
  created_at: ISODateString
  updated_at: ISODateString
}

/** Body for `POST /api/automations` and `PATCH /api/automations/:id`. */
export type AutomationInput = Pick<
  Automation,
  | 'name'
  | 'trigger_type'
  | 'keywords'
  | 'match_type'
  | 'trigger_tag_id'
  | 'steps'
  | 'cooldown_hours'
  | 'business_hours'
  | 'is_active'
  | 'priority'
>

/** One contact's progress through an automation (`GET /api/automations/:id/runs`). */
export type AutomationRun = {
  id: UUID
  status: AutomationRunStatus
  step_index: number
  next_run_at: ISODateString | null
  last_error: string | null
  created_at: ISODateString
  contact: { name: string | null; phone: string } | null
}

/** Service-role only (no RLS policies) — listed for completeness. */
export type WebhookEvent = {
  id: number
  workspace_id: UUID | null
  payload: Json
  processed: boolean
  error: string | null
  received_at: ISODateString
}

// ───────────────────────── RPC results ─────────────────────────

export type DashboardSeriesPoint = {
  /** YYYY-MM-DD */
  date: string
  sent: number
  delivered: number
  read: number
  failed: number
  inbound: number
}

/** `dashboard_stats(p_workspace, p_days)` */
export type DashboardStats = {
  contacts_total: number
  contacts_opted_in: number
  contacts_new: number
  open_conversations: number
  unread_conversations: number
  campaigns_total: number
  campaigns_active: number
  outbound: number
  sent: number
  delivered: number
  read: number
  failed: number
  inbound: number
  series: DashboardSeriesPoint[]
}

// ───────────────────────── composed shapes ─────────────────────────

export type ContactWithTags = Contact & { tags: Tag[] }
export type ConversationWithContact = Conversation & { contact: Contact | null }
