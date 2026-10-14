import { useRef, useState, type DragEvent } from 'react'
import { ImageIcon, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { CopyButton } from '@/components/shared/CopyButton'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getErrorMessage } from '@/lib/api'
import { formatBytes, formatDate } from '@/lib/format'
import { IMAGE_MIME_TYPES } from '@/lib/media'
import type { MediaAsset } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useDeleteMedia, useMedia, useUploadMedia } from './useMedia'

const ACCEPT = IMAGE_MIME_TYPES.join(',')

export default function MediaPage() {
  const media = useMedia()
  const upload = useUploadMedia()
  const remove = useDeleteMedia()
  const fileInput = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [toDelete, setToDelete] = useState<MediaAsset | null>(null)

  const busy = progress !== null
  const assets = media.data ?? []

  /** Uploads one after another so progress stays meaningful and the API/Storage aren't flooded. */
  const uploadFiles = async (list: FileList | File[] | null) => {
    const files = Array.from(list ?? [])
    if (files.length === 0) return
    const failures: string[] = []
    let uploaded = 0
    setProgress({ done: 0, total: files.length })
    for (const [i, file] of files.entries()) {
      try {
        await upload.mutateAsync(file)
        uploaded += 1
      } catch (err) {
        failures.push(getErrorMessage(err))
      }
      setProgress({ done: i + 1, total: files.length })
    }
    setProgress(null)
    if (uploaded > 0) toast.success(uploaded === 1 ? 'Image uploaded' : `${uploaded} images uploaded`)
    if (failures.length) toast.error(failures.length === 1 ? 'One image wasn’t uploaded' : `${failures.length} images weren’t uploaded`, { description: failures[0] })
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    if (!busy) void uploadFiles(e.dataTransfer.files)
  }

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    if (!busy) setDragging(true)
  }

  return (
    <>
      <PageHeader
        title="Media"
        description="Images for template headers and campaigns. Upload a JPEG, PNG or WebP up to 5 MB."
        actions={
          <Button onClick={() => fileInput.current?.click()} disabled={busy}>
            <Upload /> Upload
          </Button>
        }
      />

      <input
        ref={fileInput}
        type="file"
        accept={ACCEPT}
        multiple
        className="hidden"
        aria-label="Upload images"
        onChange={(e) => {
          void uploadFiles(e.target.files)
          e.target.value = ''
        }}
      />

      <div
        onDragOver={onDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={onDrop}
        className={cn(
          'mb-5 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card/60 px-4 text-center transition-colors',
          assets.length ? 'py-5' : 'py-12',
          dragging && 'border-primary bg-primary/5',
        )}
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-muted">
          <ImageIcon className="size-5 text-muted-foreground" aria-hidden />
        </span>
        {assets.length === 0 && !media.isPending ? (
          <>
            <p className="text-sm font-medium">No media yet</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Drop images here or use Upload. Images are compressed automatically before they’re stored.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{dragging ? 'Drop to upload' : 'Drag and drop images here'}</p>
        )}
        {busy ? (
          <div className="mt-1 flex w-full max-w-xs flex-col gap-1.5" role="status" aria-live="polite">
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
            </div>
            <p className="font-numeric text-xs text-muted-foreground">
              Uploading {progress.done + 1 > progress.total ? progress.total : progress.done + 1} of {progress.total}…
            </p>
          </div>
        ) : null}
        {assets.length === 0 && !media.isPending && !busy ? (
          <Button variant="outline" className="mt-2" onClick={() => fileInput.current?.click()}>
            <Upload /> Upload images
          </Button>
        ) : null}
      </div>

      {media.isPending ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" aria-busy="true" aria-label="Loading media">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="overflow-hidden rounded-xl border bg-card">
              <Skeleton className="aspect-square rounded-none" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : media.isError ? (
        <EmptyState title="Couldn’t load your media" description={getErrorMessage(media.error)} action={<Button variant="outline" onClick={() => void media.refetch()}>Try again</Button>} />
      ) : assets.length === 0 ? null : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" aria-label="Media library">
          {assets.map((a) => (
            <li key={a.id} className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-xs transition-[box-shadow,border-color] hover:border-primary/30 hover:shadow-md">
              <div className="relative aspect-square overflow-hidden bg-muted">
                <img src={a.public_url} alt={a.name} loading="lazy" decoding="async" className="size-full object-cover" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 p-3">
                <p className="truncate text-sm font-medium" title={a.name}>
                  {a.name}
                </p>
                <p className="truncate font-numeric text-[11px] text-muted-foreground">
                  {formatBytes(a.size_bytes)} · {formatDate(a.created_at)}
                </p>
                <div className="mt-auto flex items-center justify-end gap-1 pt-2">
                  <CopyButton value={a.public_url} variant="ghost" size="icon" aria-label={`Copy URL of ${a.name}`} toastMessage="Image URL copied" />
                  <Button variant="ghost" size="icon" aria-label={`Delete ${a.name}`} onClick={() => setToDelete(a)} className="text-muted-foreground hover:text-destructive">
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description="The image is removed from your library. Templates and campaigns that use it will lose the image, so they may be unable to send."
        confirmLabel="Delete image"
        onConfirm={async () => {
          if (!toDelete) return
          await remove.mutateAsync(toDelete)
          toast.success('Image deleted')
          setToDelete(null)
        }}
      />
    </>
  )
}
