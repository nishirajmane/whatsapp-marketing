import { useId, useRef, useState } from 'react'
import { ImageIcon, Upload } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/shared/EmptyState'
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog'
import { SearchInput } from '@/components/shared/SearchInput'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getErrorMessage } from '@/lib/api'
import { formatBytes } from '@/lib/format'
import { IMAGE_MIME_TYPES } from '@/lib/media'
import type { MediaAsset } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useMedia, useUploadMedia } from '@/pages/media/useMedia'

export type MediaPickerProps = {
  id?: string
  /** Selected asset (null when nothing is chosen yet). */
  value: MediaAsset | null
  /** Shown instead of the asset thumbnail when `value` is null but a URL is already known (e.g. a saved draft). */
  previewUrl?: string | null
  onChange: (asset: MediaAsset) => void
  /** Only assets of this kind are listed. Defaults to 'image'. */
  kind?: MediaAsset['kind']
  invalid?: boolean
  disabled?: boolean
  className?: string
}

/**
 * Select a file from the workspace media library, or upload a new one.
 * Renders a trigger row; the library opens in a ResponsiveDialog (drawer on phones).
 */
export function MediaPicker({ id, value, previewUrl, onChange, kind = 'image', invalid, disabled, className }: MediaPickerProps) {
  const generatedId = useId()
  const triggerId = id ?? generatedId
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const media = useMedia()
  const upload = useUploadMedia()

  const q = query.trim().toLowerCase()
  const assets = (media.data ?? []).filter((a) => a.kind === kind && (!q || a.name.toLowerCase().includes(q)))
  const thumb = value?.public_url ?? previewUrl ?? null

  const choose = (asset: MediaAsset) => {
    onChange(asset)
    setOpen(false)
  }

  const onFiles = async (files: FileList | null) => {
    const file = files?.[0]
    if (fileInput.current) fileInput.current.value = ''
    if (!file) return
    try {
      const asset = await upload.mutateAsync(file)
      toast.success('Image uploaded')
      choose(asset)
    } catch (err) {
      toast.error('Upload failed', { description: getErrorMessage(err) })
    }
  }

  return (
    <>
      <button
        type="button"
        id={triggerId}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-invalid={invalid || undefined}
        onClick={() => setOpen(true)}
        className={cn(
          'flex w-full min-w-0 items-center gap-3 rounded-lg border bg-background p-2 text-left transition-colors outline-none hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60',
          invalid && 'border-destructive/60',
          className,
        )}
      >
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
          {thumb ? (
            <img src={thumb} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <ImageIcon className="size-5 text-muted-foreground" aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{value ? value.name : thumb ? 'Image selected' : 'Choose an image'}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {value ? `${formatBytes(value.size_bytes)} · from your media library` : 'From your media library, or upload a new one'}
          </span>
        </span>
        <span className="shrink-0 px-2 text-xs font-medium text-primary-ink">{thumb ? 'Change' : 'Choose'}</span>
      </button>

      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        size="lg"
        title="Choose an image"
        description="Pick from your media library or upload a new file."
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchInput onSearch={setQuery} placeholder="Search images" className="sm:max-w-none sm:flex-1" />
            <input
              ref={fileInput}
              type="file"
              accept={IMAGE_MIME_TYPES.join(',')}
              className="hidden"
              onChange={(e) => void onFiles(e.target.files)}
              aria-label="Upload image"
            />
            <Button type="button" variant="outline" onClick={() => fileInput.current?.click()} disabled={upload.isPending} className="sm:shrink-0">
              <Upload /> Upload new
            </Button>
          </div>

          {upload.isPending ? (
            <div className="flex flex-col gap-1.5" role="status" aria-live="polite">
              <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
              </div>
              <p className="text-xs text-muted-foreground">Uploading…</p>
            </div>
          ) : null}

          <div className="max-h-[55vh] overflow-y-auto pr-1">
            {media.isPending ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="aspect-square rounded-lg" />
                ))}
              </div>
            ) : media.isError ? (
              <EmptyState variant="plain" size="sm" title="Couldn’t load your images" description={getErrorMessage(media.error)} />
            ) : assets.length === 0 ? (
              <EmptyState
                variant="plain"
                size="sm"
                icon={ImageIcon}
                title={q ? 'No images match your search' : 'No images yet'}
                description={q ? undefined : 'Upload an image to use it here.'}
              />
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="list" aria-label="Images">
                {assets.map((a) => {
                  const selected = value?.id === a.id
                  return (
                    <div key={a.id} role="listitem">
                      <button
                        type="button"
                        onClick={() => choose(a)}
                        aria-pressed={selected}
                        aria-label={`Use ${a.name}`}
                        className={cn(
                          'group relative block w-full overflow-hidden rounded-lg border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                          selected ? 'border-primary ring-2 ring-primary/60' : 'hover:border-primary/40',
                        )}
                      >
                        <img src={a.public_url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                        <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-1.5 pt-4 pb-1 text-left text-[10px] text-white">
                          {a.name}
                        </span>
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </ResponsiveDialog>
    </>
  )
}
