/**
 * Media library: client-side image compression, upload to the public `media`
 * bucket and `media_assets` rows. Nothing here talks to Meta — the API does
 * that when a template or campaign needs the file.
 */
import { supabase } from './supabase'
import type { MediaAsset, TemplateComponent } from './types'

export const MEDIA_BUCKET = 'media'
export const MEDIA_COLUMNS = 'id, workspace_id, kind, name, mime_type, size_bytes, storage_path, public_url, meta_handle, created_by, created_at' as const

export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const COMPRESS_OVER_BYTES = 1024 * 1024
const MAX_DIMENSION = 1600
const JPEG_QUALITY = 0.82

const EXTENSION: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/** Friendly, user-facing error (safe to show in a toast). */
export class MediaError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MediaError'
  }
}

export function isAllowedImage(file: Pick<File, 'type'>): boolean {
  return (IMAGE_MIME_TYPES as readonly string[]).includes(file.type)
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new MediaError('Could not process this image.'))), type, quality)
  })
}

function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = ctx.getImageData(0, 0, width, height)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true
  return false
}

/**
 * Images over 1 MB are drawn to a canvas capped at 1600 px (longest side) and
 * re-encoded: JPEG q0.82, or PNG when the picture has transparency. Smaller
 * files — and any file that would not get smaller — are returned untouched.
 */
export async function compressImage(file: File): Promise<File> {
  if (file.size <= COMPRESS_OVER_BYTES) return file

  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)

    const type = hasTransparency(ctx, width, height) ? 'image/png' : 'image/jpeg'
    const blob = await canvasToBlob(canvas, type, type === 'image/jpeg' ? JPEG_QUALITY : undefined)
    if (blob.size >= file.size) return file
    return new File([blob], file.name, { type, lastModified: Date.now() })
  } finally {
    bitmap.close()
  }
}

/**
 * Validates, compresses and uploads one image into the workspace folder, then
 * records it in `media_assets`. Throws `MediaError` with a friendly message.
 *
 * Progress: supabase-js v2 Storage does not report upload progress, so the UI
 * shows an indeterminate bar while this promise is pending.
 */
export async function uploadMedia(workspaceId: string, file: File): Promise<MediaAsset> {
  if (!isAllowedImage(file)) throw new MediaError(`“${file.name}” isn’t supported. Use a JPEG, PNG or WebP image.`)

  const prepared = await compressImage(file)
  if (prepared.size > MAX_IMAGE_BYTES) {
    throw new MediaError(`“${file.name}” is still over 5 MB after compression. Try a smaller image.`)
  }

  const { data: session } = await supabase.auth.getSession()
  const userId = session.session?.user.id
  if (!userId) throw new MediaError('Your session has expired. Please sign in again.')

  const ext = EXTENSION[prepared.type] ?? 'jpg'
  const path = `${workspaceId}/${crypto.randomUUID()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, prepared, { contentType: prepared.type, cacheControl: '31536000', upsert: false })
  if (uploadError) throw new MediaError(`Upload failed for “${file.name}”. ${uploadError.message}`)

  const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path)

  const { data, error } = await supabase
    .from('media_assets')
    .insert({
      workspace_id: workspaceId,
      kind: 'image',
      name: file.name,
      mime_type: prepared.type,
      size_bytes: prepared.size,
      storage_path: path,
      public_url: pub.publicUrl,
      created_by: userId,
    })
    .select(MEDIA_COLUMNS)
    .single()

  if (error || !data) {
    // Don't leave an orphaned object behind.
    void supabase.storage.from(MEDIA_BUCKET).remove([path])
    throw new MediaError(`Couldn’t save “${file.name}”. Please try again.`)
  }
  return data as MediaAsset
}

/** Deletes the row (RLS: workspace members) and, best effort, the stored file. */
export async function deleteMedia(asset: Pick<MediaAsset, 'id' | 'workspace_id' | 'storage_path'>): Promise<void> {
  const { error } = await supabase.from('media_assets').delete().eq('id', asset.id).eq('workspace_id', asset.workspace_id)
  if (error) throw new MediaError('Couldn’t delete this image. Please try again.')
  void supabase.storage.from(MEDIA_BUCKET).remove([asset.storage_path])
}

/**
 * The Meta header handle an IMAGE template was submitted with. It matches
 * `media_assets.meta_handle` for the asset the API uploaded, which lets lists
 * find a thumbnail without another column on `templates`.
 */
export function imageHeaderHandle(components: TemplateComponent[] | null | undefined): string | null {
  const header = components?.find((c) => c.type === 'HEADER')
  if (!header || header.type !== 'HEADER' || header.format !== 'IMAGE') return null
  return header.example?.header_handle?.[0] ?? null
}
