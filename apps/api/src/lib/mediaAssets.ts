import { ok, one } from './db.js';
import { HttpError, notFound } from './errors.js';
import { MetaError } from './meta.js';
import { checkUploadable, MAX_UPLOAD_BYTES, uploadToMeta } from './metaUpload.js';
import { supabase } from './supabase.js';

export interface MediaAssetRow {
  id: string;
  workspace_id: string;
  kind: 'image' | 'video' | 'document';
  name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  public_url: string;
  meta_handle: string | null;
  created_by: string | null;
  created_at: string;
}

/** Builds the template HEADER component for an image handle. */
export function buildImageHeader(handle: string) {
  return { type: 'HEADER', format: 'IMAGE', example: { header_handle: [handle] } };
}

/** Puts `header` first and drops any existing HEADER from `components`. */
export function withHeaderFirst<T extends { type: string }>(components: T[], header: object): Array<T | object> {
  return [header, ...components.filter((c) => c.type.toUpperCase() !== 'HEADER')];
}

function uploadGuardError(reason: 'UNSUPPORTED_MEDIA' | 'TOO_LARGE'): HttpError {
  return reason === 'UNSUPPORTED_MEDIA'
    ? new HttpError(415, 'UNSUPPORTED_MEDIA', 'Only JPEG, PNG or WebP images can be used for now')
    : new HttpError(415, 'UNSUPPORTED_MEDIA', 'Media file exceeds the 16 MB limit');
}

/** Loads the asset (workspace-scoped) and ensures it has a Meta upload handle, uploading if needed. */
export async function ensureMetaHandle(workspaceId: string, assetId: string, token: string): Promise<MediaAssetRow> {
  const asset = one<MediaAssetRow>(
    await supabase.from('media_assets').select('*').eq('id', assetId).eq('workspace_id', workspaceId).maybeSingle(),
    'findMediaAsset',
  );
  if (!asset) throw notFound('Media asset');
  if (asset.meta_handle) return asset;

  const pre = checkUploadable(asset.mime_type, asset.size_bytes);
  if (!pre.ok) throw uploadGuardError(pre.reason);

  let bytes: Uint8Array;
  try {
    const res = await fetch(asset.public_url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (Number(res.headers.get('content-length') ?? 0) > MAX_UPLOAD_BYTES) throw uploadGuardError('TOO_LARGE');
    bytes = new Uint8Array(await res.arrayBuffer());
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(502, 'META_UPLOAD_FAILED', 'Could not read the media file from storage');
  }
  const post = checkUploadable(asset.mime_type, bytes.byteLength);
  if (!post.ok) throw uploadGuardError(post.reason);

  let handle: string;
  try {
    handle = await uploadToMeta(token, bytes, asset.mime_type, asset.name);
  } catch (err) {
    if (err instanceof MetaError) throw new HttpError(502, 'META_UPLOAD_FAILED', err.message);
    throw err;
  }

  ok(await supabase.from('media_assets').update({ meta_handle: handle }).eq('id', asset.id), 'saveMetaHandle');
  return { ...asset, meta_handle: handle };
}
