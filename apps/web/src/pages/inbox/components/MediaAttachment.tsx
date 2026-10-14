import { useEffect, useRef, useState } from 'react'
import { Download, FileText, ImageIcon, Loader2, Mic, Play, RotateCcw, Sticker, Video } from 'lucide-react'
import { toast } from 'sonner'

import { api, getErrorMessage } from '@/lib/api'
import { downloadBlob } from '@/lib/csv'
import { cn } from '@/lib/utils'

export type MediaKind = 'image' | 'video' | 'audio' | 'document' | 'sticker'

type Props = {
  kind: MediaKind
  mediaId: string | null
  filename?: string | null
  mimeType?: string | null
}

/** Fetch a WhatsApp media id into an object URL on demand; revoked on unmount. */
function useLazyMedia(mediaId: string | null) {
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'ready' | 'error'; url?: string; error?: string }>({ status: 'idle' })

  const urlRef = useRef<string | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
  }, [])

  const load = async () => {
    if (!mediaId || state.status === 'loading') return
    setState({ status: 'loading' })
    try {
      const url = await api.media.objectUrl(mediaId)
      if (!mounted.current) {
        URL.revokeObjectURL(url)
        return
      }
      urlRef.current = url
      setState({ status: 'ready', url })
    } catch (err) {
      if (mounted.current) setState({ status: 'error', error: getErrorMessage(err, 'Media is no longer available') })
    }
  }
  return { ...state, load }
}

const KIND_META: Record<MediaKind, { icon: typeof ImageIcon; label: string }> = {
  image: { icon: ImageIcon, label: 'Photo' },
  sticker: { icon: Sticker, label: 'Sticker' },
  video: { icon: Video, label: 'Video' },
  audio: { icon: Mic, label: 'Voice message' },
  document: { icon: FileText, label: 'Document' },
}

function fileExtension(name: string | null | undefined, mime: string | null | undefined) {
  const fromName = name?.split('.').pop()
  if (fromName && fromName.length <= 5 && name?.includes('.')) return fromName.toUpperCase()
  const fromMime = mime?.split('/').pop()?.split(';')[0]
  return fromMime ? fromMime.toUpperCase().slice(0, 4) : 'FILE'
}

/** Media message body: click-to-load preview for image/video/audio/sticker, download chip for documents. */
export function MediaAttachment({ kind, mediaId, filename, mimeType }: Props) {
  const media = useLazyMedia(mediaId)
  const [downloading, setDownloading] = useState(false)
  const meta = KIND_META[kind]
  const Icon = meta.icon

  if (!mediaId) {
    return (
      <div className="flex items-center gap-2 rounded-md bg-black/5 px-3 py-2.5 text-[13px] text-wa-meta dark:bg-white/8">
        <Icon className="size-4" aria-hidden /> {meta.label} unavailable
      </div>
    )
  }

  if (kind === 'document') {
    const download = async () => {
      setDownloading(true)
      try {
        const blob = await api.media.blob(mediaId)
        downloadBlob(blob, filename || `document.${fileExtension(filename, blob.type || mimeType).toLowerCase()}`)
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not download the document'))
      } finally {
        setDownloading(false)
      }
    }
    return (
      <div className="flex min-w-0 items-center gap-2.5 rounded-md bg-black/5 p-2.5 dark:bg-white/8">
        <span className="flex h-10 w-8 shrink-0 items-center justify-center rounded-[3px] bg-primary/80 text-[8px] font-bold text-primary-foreground">
          {fileExtension(filename, mimeType)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium">{filename || 'Document'}</p>
          <p className="text-[11px] text-wa-meta">{mimeType || 'File'}</p>
        </div>
        <button
          type="button"
          onClick={() => void download()}
          disabled={downloading}
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-wa-meta transition-colors hover:bg-black/5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:hover:bg-white/10"
          aria-label={`Download ${filename || 'document'}`}
        >
          {downloading ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
        </button>
      </div>
    )
  }

  if (media.status === 'ready' && media.url) {
    if (kind === 'image' || kind === 'sticker') {
      return (
        <a href={media.url} target="_blank" rel="noopener noreferrer" className="block focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <img
            src={media.url}
            alt={kind === 'sticker' ? 'Sticker' : 'Photo from customer'}
            className={cn('rounded-md object-cover', kind === 'sticker' ? 'size-32 bg-transparent object-contain' : 'max-h-80 w-full min-w-48')}
          />
        </a>
      )
    }
    if (kind === 'video') return <video src={media.url} controls playsInline className="max-h-80 w-full min-w-48 rounded-md bg-black" />
    return <audio src={media.url} controls className="h-10 w-64 max-w-full" />
  }

  const loading = media.status === 'loading'
  return (
    <button
      type="button"
      onClick={() => void media.load()}
      disabled={loading}
      className={cn(
        'group/media flex w-full min-w-48 flex-col items-center justify-center gap-1.5 rounded-md bg-gradient-to-br from-black/4 to-black/10 text-wa-meta transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:from-white/5 dark:to-white/10',
        kind === 'audio' ? 'h-14 flex-row px-3' : 'aspect-[4/3] max-h-56',
      )}
      aria-label={media.status === 'error' ? `Retry loading ${meta.label.toLowerCase()}` : `Load ${meta.label.toLowerCase()}`}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-background/80 shadow-sm">
        {loading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : media.status === 'error' ? (
          <RotateCcw className="size-4" />
        ) : kind === 'video' || kind === 'audio' ? (
          <Play className="ml-0.5 size-4 fill-current" />
        ) : (
          <Icon className="size-4" />
        )}
      </span>
      <span className="text-xs font-medium">
        {media.status === 'error' ? media.error : loading ? 'Loading…' : `Tap to load ${meta.label.toLowerCase()}`}
      </span>
    </button>
  )
}
