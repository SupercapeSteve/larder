import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { rpcErrorMessage } from '@/lib/authErrors'
import { readLocal, writeLocal } from '@/lib/storage'
import {
  PHOTO_BUCKET,
  PHOTO_OFFLINE_MESSAGE,
  SIGNED_URL_FRESH_MS,
  photoBlob,
  photoPathFor,
  signPhoto,
} from '@/lib/itemPhotos'
import { ITEM_COLUMNS, isConnectivityError, upsertItemInCache } from '@/hooks/useItems'
import type { Item } from '@/types/database'

/** A signed URL for a photo path, refreshed before it expires. Memory only. */
export function usePhotoUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ['photo-url', path ?? 'none'],
    enabled: Boolean(path),
    queryFn: () => signPhoto(path as string),
    staleTime: SIGNED_URL_FRESH_MS,
    gcTime: SIGNED_URL_FRESH_MS,
    retry: 1,
    refetchOnWindowFocus: false,
  })
}

function offline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

function removeQuietly(path: string | null): void {
  if (!path || path.startsWith('dev:')) return
  void supabase.storage.from(PHOTO_BUCKET).remove([path]).catch(() => undefined)
}

/**
 * Add or replace an item's photo. Not queued offline: there is nothing useful
 * to show for a photo that hasn't uploaded, so it simply asks for a connection.
 * Deliberately separate from the item sheet's Save, which never sends
 * photo_path, so a stale form can't undo a photo change.
 */
export function useSetItemPhoto() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ item, file }: { item: Item; file: File }): Promise<Item> => {
      if (offline()) throw new Error(PHOTO_OFFLINE_MESSAGE)
      const blob = await photoBlob(file)
      const path = photoPathFor(item)

      const { error: uploadError } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false })
      if (uploadError) {
        throw new Error(isConnectivityError(uploadError) ? PHOTO_OFFLINE_MESSAGE : rpcErrorMessage(uploadError))
      }

      const { data, error } = await supabase
        .from('items')
        .update({ photo_path: path })
        .eq('id', item.id)
        .select(ITEM_COLUMNS)
        .single()
      if (error) {
        removeQuietly(path)
        if (isConnectivityError(error)) throw new Error(PHOTO_OFFLINE_MESSAGE)
        if (error.code === 'PGRST116') {
          throw new Error('That item hasn’t finished saving yet. Try again in a moment.')
        }
        throw new Error(rpcErrorMessage(error))
      }
      // Pointer first, then the old file: a failed delete only leaves an
      // orphan (swept later), never an item pointing at nothing.
      if (item.photo_path && item.photo_path !== path) removeQuietly(item.photo_path)
      return data
    },
    onSuccess: (item) => upsertItemInCache(client, item.list_id, item),
  })
}

export function useRemoveItemPhoto() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (item: Item): Promise<Item> => {
      if (offline()) throw new Error(PHOTO_OFFLINE_MESSAGE)
      const { data, error } = await supabase
        .from('items')
        .update({ photo_path: null })
        .eq('id', item.id)
        .select(ITEM_COLUMNS)
        .single()
      if (error) {
        throw new Error(isConnectivityError(error) ? PHOTO_OFFLINE_MESSAGE : rpcErrorMessage(error))
      }
      removeQuietly(item.photo_path)
      return data
    },
    onSuccess: (item) => upsertItemInCache(client, item.list_id, item),
  })
}

const SWEEP_EVERY_MS = 24 * 60 * 60 * 1000
const ORPHAN_AFTER_MS = 24 * 60 * 60 * 1000

/**
 * Deleting an item leaves its photo in place so Undo can bring both back.
 * Once a day, an editor's device removes photos in this list that no item
 * points at and that are over a day old.
 *
 * The references come straight from the server, never from the query cache:
 * the cache restored at start-up can be days old, and any local write marks it
 * "fetched", so sweeping against it could delete live photos.
 */
export function usePhotoSweep(listId: string | undefined, enabled: boolean) {
  const ran = useRef(false)
  useEffect(() => {
    if (ran.current || !enabled || !listId || offline()) return
    const key = `photoSweep.${listId}`
    const last = Number(readLocal(key) ?? 0)
    if (Date.now() - last < SWEEP_EVERY_MS) return
    ran.current = true

    void (async () => {
      const { data: objects, error: listError } = await supabase.storage
        .from(PHOTO_BUCKET)
        .list(listId, { limit: 1000 })
      if (listError || !objects) return
      const cutoff = Date.now() - ORPHAN_AFTER_MS
      const old = objects.filter((o) => o.id && o.created_at && Date.parse(o.created_at) < cutoff)
      if (old.length === 0) {
        writeLocal(key, String(Date.now()))
        return
      }
      // Read the references after listing, so a photo attached in between is
      // still counted. A capped or failed read means we don't know: stop.
      const { data: rows, error } = await supabase
        .from('items')
        .select('photo_path')
        .eq('list_id', listId)
        .not('photo_path', 'is', null)
        .limit(1000)
      if (error || !rows || rows.length >= 1000) return
      const referenced = new Set(rows.map((r) => r.photo_path))
      const orphans = old.map((o) => `${listId}/${o.name}`).filter((path) => !referenced.has(path))
      if (orphans.length > 0) {
        const { error: removeError } = await supabase.storage.from(PHOTO_BUCKET).remove(orphans)
        if (removeError) return
      }
      writeLocal(key, String(Date.now()))
    })().catch(() => undefined)
  }, [listId, enabled])
}
