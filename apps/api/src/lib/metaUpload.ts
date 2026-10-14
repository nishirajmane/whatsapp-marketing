import { env } from '../env.js';
import { MetaError, toMetaError } from './meta.js';

const TIMEOUT_MS = 60_000;
const GRAPH = `https://graph.facebook.com/${env.META_WHATSAPP_API_VERSION}`;

export const MAX_UPLOAD_BYTES = 16 * 1024 * 1024;
export const UPLOAD_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type UploadGuard = { ok: true } | { ok: false; reason: 'UNSUPPORTED_MEDIA' | 'TOO_LARGE' };

/** Pure guard: only jpeg/png/webp images up to 16 MB are accepted for Meta upload. */
export function checkUploadable(mime: string | null | undefined, sizeBytes: number): UploadGuard {
  const base = (mime ?? '').split(';')[0]!.trim().toLowerCase();
  if (!(UPLOAD_MIME_TYPES as readonly string[]).includes(base)) return { ok: false, reason: 'UNSUPPORTED_MEDIA' };
  if (sizeBytes > MAX_UPLOAD_BYTES) return { ok: false, reason: 'TOO_LARGE' };
  return { ok: true };
}

async function graphJson<T>(url: URL, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    const reason = err instanceof Error && err.name === 'TimeoutError' ? 'timed out' : 'network error';
    throw new MetaError(`Meta upload request ${reason}`, null, null, 0);
  }
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // non-JSON body
  }
  if (!res.ok) throw toMetaError(res.status, json);
  return json as T;
}

/** Meta Resumable Upload API: returns the file handle usable as a template `header_handle`. */
export async function uploadToMeta(token: string, bytes: Uint8Array, mime: string, fileName: string): Promise<string> {
  const appId = env.META_WHATSAPP_APP_ID;
  if (!appId) throw new MetaError('META_WHATSAPP_APP_ID is not configured; media uploads are unavailable', null, null, 0);

  const start = new URL(`${GRAPH}/${appId}/uploads`);
  start.searchParams.set('file_name', fileName);
  start.searchParams.set('file_length', String(bytes.byteLength));
  start.searchParams.set('file_type', mime);
  const session = await graphJson<{ id?: string }>(start, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!session.id) throw new MetaError('Meta did not return an upload session id', null, null, 502);

  const done = await graphJson<{ h?: string }>(new URL(`${GRAPH}/${session.id}`), {
    method: 'POST',
    headers: { Authorization: `OAuth ${token}`, file_offset: '0' },
    body: bytes as unknown as Blob,
  });
  if (!done.h) throw new MetaError('Meta did not return a file handle', null, null, 502);
  return done.h;
}
