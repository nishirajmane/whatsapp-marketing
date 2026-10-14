import { env } from '../env.js';

const BASE_URL = `https://graph.facebook.com/${env.META_WHATSAPP_API_VERSION}`;
const TIMEOUT_MS = 30_000;

interface GraphErrorBody {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    fbtrace_id?: string;
    error_data?: { details?: string; messaging_product?: string };
  };
}

/** A failed Graph API call (error response from Meta, or network failure/timeout when `httpStatus` is 0). */
export class MetaError extends Error {
  constructor(
    message: string,
    public readonly code: number | null,
    public readonly subcode: number | null,
    public readonly httpStatus: number,
    public readonly details: string | null = null,
  ) {
    super(message);
    this.name = 'MetaError';
  }

  get isNetworkError(): boolean {
    return this.httpStatus === 0;
  }
}

export function toMetaError(status: number, json: unknown): MetaError {
  const e = (json as GraphErrorBody | null)?.error;
  const details = e?.error_data?.details ?? null;
  const base = e?.message ?? `Meta API request failed (HTTP ${status})`;
  const message = details && !base.includes(details) ? `${base} - ${details}` : base;
  return new MetaError(message, e?.code ?? null, e?.error_subcode ?? null, status, details);
}

export interface MetaRequestOptions {
  query?: Record<string, string | number | undefined>;
  body?: unknown;
}

export async function metaRequest<T>(
  token: string,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  opts: MetaRequestOptions = {},
): Promise<T> {
  const url = new URL(`${BASE_URL}${path.startsWith('/') ? path : `/${path}`}`);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const reason = err instanceof Error && err.name === 'TimeoutError' ? 'timed out' : 'network error';
    throw new MetaError(`Meta API request ${reason}`, null, null, 0);
  }

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // Non-JSON body: fall through with null.
  }
  if (!res.ok) throw toMetaError(res.status, json);
  return json as T;
}

export const metaGet = <T>(token: string, path: string, query?: MetaRequestOptions['query']) =>
  metaRequest<T>(token, 'GET', path, { query });
export const metaPost = <T>(token: string, path: string, body?: unknown) =>
  metaRequest<T>(token, 'POST', path, { body: body ?? {} });
export const metaDelete = <T>(token: string, path: string, query?: MetaRequestOptions['query']) =>
  metaRequest<T>(token, 'DELETE', path, { query });

/** Raw authenticated download (media bytes). */
export async function metaDownload(token: string, url: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(60_000) });
  } catch {
    throw new MetaError('Media download failed', null, null, 0);
  }
  if (!res.ok) throw new MetaError(`Media download failed (HTTP ${res.status})`, null, null, res.status);
  return res;
}

// ───────────────────────── typed endpoints ─────────────────────────

export interface PhoneNumberInfo {
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
  messaging_limit_tier?: string;
  /** Newer replacement for messaging_limit_tier (limits now live at the business-portfolio level). */
  whatsapp_business_manager_messaging_limit?: string;
  name_status?: string;
}

const FIELD_SETS = [
  'display_phone_number,verified_name,quality_rating,messaging_limit_tier,whatsapp_business_manager_messaging_limit,name_status',
  'display_phone_number,verified_name,quality_rating,messaging_limit_tier,name_status',
  'display_phone_number,verified_name,quality_rating',
];

/** Fetch phone-number details; retries with fewer fields if Meta rejects one (code 100). */
export async function getPhoneNumberInfo(token: string, phoneNumberId: string): Promise<PhoneNumberInfo> {
  for (const [i, fields] of FIELD_SETS.entries()) {
    try {
      const info = await metaGet<PhoneNumberInfo>(token, `/${phoneNumberId}`, { fields });
      return {
        ...info,
        messaging_limit_tier: info.messaging_limit_tier ?? info.whatsapp_business_manager_messaging_limit,
      };
    } catch (err) {
      if (!(err instanceof MetaError && err.code === 100) || i === FIELD_SETS.length - 1) throw err;
    }
  }
  throw new Error('unreachable');
}

export interface SendResponse {
  messages?: Array<{ id: string }>;
}

export async function sendMessage(
  token: string,
  phoneNumberId: string,
  to: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const res = await metaPost<SendResponse>(token, `/${phoneNumberId}/messages`, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    ...payload,
  });
  const id = res.messages?.[0]?.id;
  if (!id) throw new MetaError('Meta did not return a message id', null, null, 502);
  return id;
}
