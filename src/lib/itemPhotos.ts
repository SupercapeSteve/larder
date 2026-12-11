/**
 * Item photos: one JPEG per item in the private `item-photos` bucket.
 *
 * Path: <list_id>/<item_id>_<uuid>.jpg. The list folder is what the storage
 * policies check (same gates as the items), the item prefix is what the
 * database pins `items.photo_path` to, and the fresh uuid keeps every path
 * immutable so a replaced photo never shows a stale cached copy.
 *
 * Photos are read through short-lived signed URLs, never public links: they
 * can show gifts, so nobody outside the household should be able to open one.
 * Signed URLs are bearer tokens, so they are kept in memory only (the
 * persisted query cache never includes them).
 */
import { supabase } from '@/lib/supabase'
import { loadImageFromFile } from '@/lib/imageResize'
import { newId } from '@/lib/itemSync'

export const PHOTO_BUCKET = 'item-photos'

/** Long edge in pixels. Sharp on a phone held up to a shelf; ~100–300 KB. */
const MAX_EDGE = 1280
const SIGNED_FOR_SECONDS = 60 * 60

export const PHOTO_OFFLINE_MESSAGE = 'Photos need a connection. Try again when you’re back online.'

export function photoPathFor(item: { id: string; list_id: string }): string {
  return `${item.list_id}/${item.id}_${newId()}.jpg`
}

/**
 * Re-encode a picked file as a JPEG no bigger than MAX_EDGE. Drawing through a
 * canvas also drops EXIF, including the GPS position a camera photo carries.
 */
export async function photoBlob(file: File): Promise<Blob> {
  const image = await loadImageFromFile(file)
  const longest = Math.max(image.naturalWidth, image.naturalHeight, 1)
  const scale = Math.min(1, MAX_EDGE / longest)
  const width = Math.max(1, Math.round(image.naturalWidth * scale))
  const height = Math.max(1, Math.round(image.naturalHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This device couldn’t prepare the photo.')
  // JPEG has no transparency: paint white first so PNG cut-outs don't go black.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)

  const encode = (quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  let blob = await encode(0.82)
  // The bucket refuses anything over 1 MB; a busy photo can need a second pass.
  if (blob && blob.size > 900_000) blob = await encode(0.6)
  if (!blob) throw new Error('This device couldn’t prepare the photo.')
  return blob
}

/* ── Signing, batched ─────────────────────────────────────────────────────── */

type Waiter = { resolve: (url: string) => void; reject: (error: Error) => void }
const waiting = new Map<string, Waiter[]>()
let scheduled = false

/** DEV harness photos (`dev:<url>`) skip storage entirely. */
function devUrl(path: string): string | null {
  return import.meta.env.DEV && path.startsWith('dev:') ? path.slice(4) : null
}

/**
 * A signed URL for one photo. Requests made in the same tick (a list full of
 * rows mounting) go out as a single createSignedUrls call.
 */
export function signPhoto(path: string): Promise<string> {
  const dev = devUrl(path)
  if (dev !== null) return Promise.resolve(dev)
  return new Promise((resolve, reject) => {
    const list = waiting.get(path) ?? []
    list.push({ resolve, reject })
    waiting.set(path, list)
    if (!scheduled) {
      scheduled = true
      setTimeout(() => void flushSigning(), 0)
    }
  })
}

async function flushSigning(): Promise<void> {
  scheduled = false
  const batch = new Map(waiting)
  waiting.clear()
  const paths = [...batch.keys()]
  for (let start = 0; start < paths.length; start += 100) {
    const chunk = paths.slice(start, start + 100)
    const fail = (error: Error) => {
      for (const path of chunk) for (const w of batch.get(path) ?? []) w.reject(error)
    }
    try {
      const { data, error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrls(chunk, SIGNED_FOR_SECONDS)
      if (error || !data) {
        fail(new Error(error?.message ?? 'Couldn’t load the photo.'))
        continue
      }
      // Answers come back in request order; match by path where echoed.
      const byPath = new Map(data.map((d) => [d.path, d]))
      chunk.forEach((path, index) => {
        const signed = byPath.get(path) ?? data[index]
        for (const w of batch.get(path) ?? []) {
          if (signed?.signedUrl && !signed.error) w.resolve(signed.signedUrl)
          else w.reject(new Error(signed?.error ?? 'Couldn’t load the photo.'))
        }
      })
    } catch (error) {
      fail(error instanceof Error ? error : new Error('Couldn’t load the photo.'))
    }
  }
}

/** How long a signed URL is treated as fresh (it lives for an hour). */
export const SIGNED_URL_FRESH_MS = 50 * 60 * 1000
