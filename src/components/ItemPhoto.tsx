import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Camera, ImageOff, Loader2, Trash2, X } from 'lucide-react'
import { useSheet } from '@/components/sheet'
import { usePhotoUrl, useRemoveItemPhoto, useSetItemPhoto } from '@/hooks/useItemPhotos'
import { PHOTO_OFFLINE_MESSAGE } from '@/lib/itemPhotos'
import type { Item } from '@/types/database'

function useOnline(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  )
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
}

/**
 * A small square thumbnail for a list row. Tapping it opens the photo full
 * size. Offline or unreachable photos simply don't show (the row stays usable).
 */
export function PhotoThumb({ path, alt }: { path: string; alt: string }) {
  const url = usePhotoUrl(path)
  const [broken, setBroken] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => setBroken(false), [url.data])

  if (url.isError || broken) return null
  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          setOpen(true)
        }}
        onPointerDown={(event) => event.stopPropagation()}
        aria-label={`Photo of ${alt}`}
        className="row-photo"
      >
        {url.data ? (
          <img src={url.data} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBroken(true)} />
        ) : null}
      </button>
      <PhotoViewer url={open ? (url.data ?? null) : null} alt={alt} onClose={() => setOpen(false)} />
    </>
  )
}

/** Full-size photo over everything. Tap anywhere, Escape or × to close. */
export function PhotoViewer({ url, alt, onClose }: { url: string | null; alt: string; onClose: () => void }) {
  const sheet = useSheet(url !== null, onClose)
  const last = useRef(url)
  if (url) last.current = url
  useEffect(() => {
    if (!url) return
    // Capture on window, before the item sheet's own Escape handler, so
    // Escape closes only the photo.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      sheet.close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [url, sheet])

  if (!sheet.mounted || !last.current) return null
  // Portalled: a row being swiped carries a transform, which would otherwise
  // trap a fixed overlay inside it. React still bubbles events through the
  // tree, so the overlay stops them before they reach the row.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo of ${alt}`}
      className="safe-x fixed inset-0 z-[70] flex items-center justify-center p-3"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation()
        sheet.close()
      }}
    >
      <div className={`animate-backdrop-in absolute inset-0 bg-black/85 ${sheet.backdropClass}`} aria-hidden />
      <img
        src={last.current}
        alt={alt}
        className={`animate-sheet-in relative max-h-[calc(var(--app-height,100dvh)-5rem)] max-w-full rounded-2xl object-contain shadow-2xl ${sheet.panelClass}`}
      />
      <button
        type="button"
        aria-label="Close photo"
        onClick={(event) => {
          event.stopPropagation()
          sheet.close()
        }}
        className="tap absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] rounded-full bg-black/50 text-white"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>
    </div>,
    document.body,
  )
}

/**
 * The photo section of the item sheet. Changes apply straight away (they are
 * not part of Save) and need a connection.
 */
export function ItemPhotoField({ item }: { item: Item }) {
  const online = useOnline()
  const setPhoto = useSetItemPhoto()
  const removePhoto = useRemoveItemPhoto()
  const url = usePhotoUrl(item.photo_path)
  const input = useRef<HTMLInputElement>(null)
  const [viewing, setViewing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busy = setPhoto.isPending || removePhoto.isPending

  useEffect(() => setError(null), [item.id])

  function pick(file: File | undefined) {
    if (!file) return
    setError(null)
    setPhoto.mutate({ item, file }, { onError: (e) => setError((e as Error).message) })
  }

  const offlineNote = !online ? PHOTO_OFFLINE_MESSAGE : null

  return (
    <div className="space-y-1.5">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          pick(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      {item.photo_path ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => url.data && setViewing(true)}
            className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-larder-100 dark:bg-larder-800"
            aria-label={`View photo of ${item.name}`}
          >
            {url.data ? (
              <img src={url.data} alt="" className="h-full w-full object-cover" draggable={false} />
            ) : url.isError ? (
              <ImageOff className="m-auto h-6 w-6 text-larder-400" aria-hidden />
            ) : null}
            {busy ? (
              <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                <Loader2 className="h-6 w-6 animate-spin text-white" aria-hidden />
              </span>
            ) : null}
          </button>
          <div className="flex min-w-0 flex-1 flex-wrap gap-2">
            <button
              type="button"
              disabled={!online || busy}
              onClick={() => input.current?.click()}
              className="btn-secondary gap-2 text-sm"
            >
              <Camera className="h-4 w-4" aria-hidden />
              Replace
            </button>
            <button
              type="button"
              disabled={!online || busy}
              onClick={() => {
                setError(null)
                removePhoto.mutate(item, { onError: (e) => setError((e as Error).message) })
              }}
              className="btn-secondary gap-2 text-sm text-red-600 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={!online || busy}
          onClick={() => input.current?.click()}
          className="btn-secondary w-full gap-2 text-sm"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Camera className="h-4 w-4" aria-hidden />}
          {busy ? 'Adding photo…' : 'Add a photo'}
        </button>
      )}
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
      ) : offlineNote ? (
        <p className="text-xs text-larder-600 dark:text-larder-400">{offlineNote}</p>
      ) : null}
      <PhotoViewer url={viewing ? (url.data ?? null) : null} alt={item.name} onClose={() => setViewing(false)} />
    </div>
  )
}
