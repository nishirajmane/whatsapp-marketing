/**
 * Typed client for the Nudge API (PLAN.md §5).
 *
 * Every `/api/*` call sends `Authorization: Bearer <supabase access token>`
 * and `x-workspace-id`. Error bodies `{ error: { code, message } }` are
 * thrown as `ApiError { status, code, message }`. Network failures/timeouts
 * become `ApiError` with status 0 and code `NETWORK_ERROR` / `TIMEOUT`.
 *
 * The API runs on Render's free tier → first request after idle can take
 * ~50s (cold start). Default timeout is 75s; use `isColdStartError()` to
 * show a friendly "server is waking up" message.
 */
import { config } from '@/config'
import { supabase } from './supabase'
import type {
  Automation,
  AutomationInput,
  AutomationRun,
  Campaign,
  Message,
  PlanUsage,
  Template,
  TemplateCategory,
  TemplateComponent,
  TemplateParameterFormat,
  VariableMapping,
  WhatsAppAccount,
} from './types'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

/** True for errors caused by the API being unreachable / still waking up. */
export function isColdStartError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT' || error.status === 502 || error.status === 503 || error.status === 504)
  )
}

/**
 * Error codes returned by the API (`error.code`). Branch on these for business logic.
 * 402: PLAN_LIMIT_MESSAGES, PLAN_LIMIT_CONTACTS · 409: WINDOW_CLOSED, OPTED_OUT, INVALID_STATUS, PHONE_IN_USE · 429: RATE_LIMITED · 403: FORBIDDEN
 */
export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'WORKSPACE_REQUIRED'
  | 'VALIDATION_ERROR'
  | 'WHATSAPP_NOT_CONNECTED'
  | 'WINDOW_CLOSED'
  | 'OPTED_OUT'
  | 'INVALID_VARIABLES'
  | 'TEMPLATE_REQUIRED'
  | 'INVALID_STATUS'
  | 'PHONE_IN_USE'
  | 'PLAN_LIMIT_MESSAGES'
  | 'PLAN_EXPIRED'
  | 'PLAN_LIMIT_CONTACTS'
  | 'RATE_LIMITED'
  | 'NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | (string & {})

/** Fallback copy for codes whose server message may be too technical. */
const CODE_MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  WHATSAPP_NOT_CONNECTED: 'Connect your WhatsApp number in Settings first.',
  RATE_LIMITED: 'Too many requests — please wait a moment and try again.',
  FORBIDDEN: 'You don’t have permission to do that. Ask a workspace owner or admin.',
  WORKSPACE_REQUIRED: 'No workspace selected. Reload the page and try again.',
  WINDOW_CLOSED: 'The 24-hour window has closed. Send an approved template instead.',
  OPTED_OUT: 'This contact has opted out of messages.',
  PHONE_IN_USE: 'This WhatsApp number is already connected to another workspace.',
  PLAN_EXPIRED: 'Your plan has expired, so you can no longer send messages. Renew your Pro plan to continue.',
  PLAN_LIMIT_MESSAGES: 'You’ve used all the messages in your free trial. Upgrade to Pro to keep sending.',
  PLAN_LIMIT_CONTACTS: 'You’ve reached the free trial limit of 50 contacts. Upgrade to Pro for unlimited contacts.',
}

/** Media-related codes: friendly copy always wins over the server message. */
const MEDIA_CODE_MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  UNSUPPORTED_MEDIA: 'WhatsApp only accepts JPEG, PNG or WebP images for headers.',
  META_UPLOAD_FAILED: 'WhatsApp couldn’t accept this image. Try another image, then submit again.',
  HEADER_MEDIA_REQUIRED: 'Choose an image for the header before submitting.',
}

/** Best-effort human message for any thrown value (for toasts). */
export function getErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof ApiError) {
    if (isColdStartError(error)) return 'The server is waking up — please try again in a few seconds.'
    const media = MEDIA_CODE_MESSAGES[error.code]
    if (media) return media
    return error.message || CODE_MESSAGES[error.code as ApiErrorCode] || fallback
  }
  if (error instanceof Error) return error.message || fallback
  if (typeof error === 'object' && error && 'message' in error && typeof error.message === 'string') return error.message
  return fallback
}

// ───────────────────────── core request ─────────────────────────

let currentWorkspaceId: string | null = null

/** Called by WorkspaceProvider whenever the active workspace changes. */
export function setApiWorkspaceId(id: string | null) {
  currentWorkspaceId = id
}

export function getApiWorkspaceId() {
  return currentWorkspaceId
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  /** ms, default 75 000 (covers Render cold starts) */
  timeout?: number
  /** override the workspace header */
  workspaceId?: string | null
  /** skip Authorization/x-workspace-id (public endpoints like /health) */
  public?: boolean
  /** response type, default json */
  responseType?: 'json' | 'blob' | 'text'
}

async function getAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, timeout = 75_000, responseType = 'json' } = options
  const headers: Record<string, string> = { Accept: responseType === 'json' ? 'application/json' : '*/*' }

  if (!options.public) {
    const token = await getAccessToken()
    if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.')
    headers.Authorization = `Bearer ${token}`
    const ws = options.workspaceId === undefined ? currentWorkspaceId : options.workspaceId
    if (ws) headers['x-workspace-id'] = ws
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), timeout)
  const onAbort = () => controller.abort(signal?.reason)
  signal?.addEventListener('abort', onAbort, { once: true })

  let res: Response
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })
  } catch (err) {
    if (signal?.aborted) throw err
    if (controller.signal.aborted) throw new ApiError(0, 'TIMEOUT', 'The server took too long to respond.')
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }

  if (!res.ok) {
    let code = `HTTP_${res.status}`
    let message = res.statusText || 'Request failed'
    let details: unknown
    try {
      const data = (await res.json()) as { error?: { code?: string; message?: string; details?: unknown } }
      if (data?.error) {
        code = data.error.code ?? code
        message = data.error.message ?? message
        details = data.error.details
      }
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, code, message, details)
  }

  if (responseType === 'blob') return (await res.blob()) as T
  if (responseType === 'text') return (await res.text()) as T
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

// ───────────────────────── endpoint helpers ─────────────────────────

export type HealthResponse = { ok: boolean; version: string; time: string }

export type WhatsAppAccountResponse = {
  account: WhatsAppAccount | null
  webhook: { url: string; verifyToken: string }
  defaults: { phoneNumberId: string | null; wabaId: string | null; hasEnvToken: boolean }
}

export type ConnectWhatsAppInput = {
  wabaId: string
  phoneNumberId: string
  /** may be omitted/empty when the API has META_WHATSAPP_ACCESS_TOKEN (defaults.hasEnvToken) */
  accessToken?: string
}

export type CreateTemplateInput = {
  name: string
  language: string
  category: TemplateCategory
  components: TemplateComponent[]
  parameterFormat?: TemplateParameterFormat
  /** IMAGE header: the API uploads the asset to Meta and builds the header itself. */
  headerMedia?: { assetId: string }
}

/** Send pacing for the current workspace (`GET/PUT /api/pacing`). */
export type PacingSettings = {
  daily_limit: number
  /** Cap in force today (warm-up aware). */
  effective_cap: number
  sent_today: number
  remaining_today: number
  warmup_enabled: boolean
  warmup_started_at: string | null
  /** 1-based warm-up day; null when warm-up is off. */
  warmup_day: number | null
  /** 0 = off. */
  frequency_cap_hours: number
}

export type PacingUpdateInput = {
  daily_limit: number
  warmup_enabled: boolean
  frequency_cap_hours: number
}

export type SendMessageInput =
  | { contactId: string; type: 'text'; text: string }
  | { contactId: string; type: 'template'; templateId: string; variables?: VariableMapping }

export const api = {
  /** Public. Also useful to wake the server early (cold start). */
  health: (signal?: AbortSignal) => apiRequest<HealthResponse>('/health', { public: true, signal, timeout: 75_000 }),

  /** Current workspace plan + usage. */
  getPlan: (signal?: AbortSignal) => apiRequest<PlanUsage>('/api/plan', { signal }),

  /** Send pacing: daily limit, warm-up and frequency cap. */
  getPacing: (signal?: AbortSignal) => apiRequest<PacingSettings>('/api/pacing', { signal }),
  updatePacing: (input: PacingUpdateInput) => apiRequest<PacingSettings>('/api/pacing', { method: 'PUT', body: input }),

  whatsapp: {
    getAccount: (signal?: AbortSignal) => apiRequest<WhatsAppAccountResponse>('/api/whatsapp/account', { signal }),
    connect: (input: ConnectWhatsAppInput) =>
      apiRequest<{ account: WhatsAppAccount }>('/api/whatsapp/connect', { method: 'POST', body: input }),
    refresh: () => apiRequest<{ account: WhatsAppAccount }>('/api/whatsapp/refresh', { method: 'POST' }),
    disconnect: () => apiRequest<{ ok: boolean }>('/api/whatsapp/account', { method: 'DELETE' }),
  },

  templates: {
    sync: () => apiRequest<{ synced: number }>('/api/templates/sync', { method: 'POST' }),
    create: (input: CreateTemplateInput) => apiRequest<{ template: Template }>('/api/templates', { method: 'POST', body: input }),
    remove: (id: string) => apiRequest<{ ok: boolean }>(`/api/templates/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },

  messages: {
    /** 409 WINDOW_CLOSED (text outside 24h) · 409 OPTED_OUT (template to opted-out contact) */
    send: (input: SendMessageInput) => apiRequest<{ message: Message }>('/api/messages/send', { method: 'POST', body: input }),
  },

  campaigns: {
    launch: (id: string, scheduledAt: string | null = null) =>
      apiRequest<{ campaign: Campaign }>(`/api/campaigns/${encodeURIComponent(id)}/launch`, {
        method: 'POST',
        body: { scheduledAt },
      }),
    cancel: (id: string) => apiRequest<{ campaign: Campaign }>(`/api/campaigns/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
    /** 409 INVALID_STATUS (not sending/scheduled) · 403 FORBIDDEN */
    pause: (id: string) => apiRequest<{ campaign: Campaign }>(`/api/campaigns/${encodeURIComponent(id)}/pause`, { method: 'POST' }),
    /** 409 INVALID_STATUS (not paused) · 403 FORBIDDEN */
    resume: (id: string) => apiRequest<{ campaign: Campaign }>(`/api/campaigns/${encodeURIComponent(id)}/resume`, { method: 'POST' }),
    test: (id: string, phone: string) =>
      apiRequest<{ ok: boolean; waMessageId: string }>(`/api/campaigns/${encodeURIComponent(id)}/test`, {
        method: 'POST',
        body: { phone },
      }),
  },

  media: {
    /** Raw blob for a WhatsApp media id (inbound images, documents …). */
    blob: (mediaId: string, signal?: AbortSignal) =>
      apiRequest<Blob>(`/api/media/${encodeURIComponent(mediaId)}`, { responseType: 'blob', signal }),
    /**
     * Fetches media and returns an object URL. Caller must
     * `URL.revokeObjectURL(url)` when done (see `useMediaUrl` pattern in FRONTEND.md).
     */
    objectUrl: async (mediaId: string, signal?: AbortSignal) => URL.createObjectURL(await api.media.blob(mediaId, signal)),
  },
} as const

// ───────────────────────── automations ─────────────────────────

/** Create a flow automation (validated server-side: VALIDATION_ERROR and TEMPLATE_NOT_APPROVED return 400). */
export function createAutomation(input: AutomationInput) {
  return apiRequest<{ automation: Automation }>('/api/automations', { method: 'POST', body: input })
}

/** Update any subset of an automation's fields (same validation as create). */
export function updateAutomation(id: string, input: Partial<AutomationInput>) {
  return apiRequest<{ automation: Automation }>(`/api/automations/${encodeURIComponent(id)}`, { method: 'PATCH', body: input })
}

export function deleteAutomation(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/automations/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/** Most recent runs first. */
export function listAutomationRuns(id: string, limit = 50, signal?: AbortSignal) {
  return apiRequest<AutomationRun[]>(`/api/automations/${encodeURIComponent(id)}/runs?limit=${limit}`, { signal })
}
