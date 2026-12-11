import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { ProgressRing } from '@/components/ProgressRing'
import { SheetGrabber, useSheet } from '@/components/sheet'
import { useScrollLock } from '@/hooks/useScrollLock'

/*
 * Rounded, colourful tiles, two across, for lists, templates and households.
 * Each tile is a real button or link, so keyboard and screen readers get a
 * single, named control with its progress read out.
 */

export function TileGrid({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ul
      aria-label={label}
      className="grid grid-cols-2 gap-3 min-[380px]:gap-3.5 sm:grid-cols-3 lg:grid-cols-4"
    >
      {children}
    </ul>
  )
}

type TileProps = {
  tone: string
  emoji: string
  title: string
  /** One short line under the title. */
  meta?: string
  /** Shows a ring top-right when given. */
  progress?: { total: number; done: number }
  selected?: boolean
  wide?: boolean
  onClick: () => void
}

export function Tile({ tone, emoji, title, meta, progress, selected, wide, onClick }: TileProps) {
  const done = progress && progress.total > 0 && progress.done === progress.total
  return (
    <li className={wide ? 'col-span-2 sm:col-span-3 lg:col-span-4' : undefined}>
      <button
        type="button"
        onClick={onClick}
        aria-current={selected ? 'true' : undefined}
        className={`list-tile ${tone} ${wide ? 'list-tile-wide' : ''} ${selected ? 'list-tile-selected' : ''}`}
      >
        <span className="flex items-start justify-between gap-2">
          <span className="list-tile-emoji" aria-hidden>
            {emoji}
          </span>
          {selected ? (
            <span className="list-tile-check" aria-hidden>
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
          ) : progress && progress.total > 0 ? (
            done ? (
              <span className="list-tile-check" aria-hidden>
                <Check className="h-4 w-4" strokeWidth={3} />
              </span>
            ) : (
              <ProgressRing total={progress.total} done={progress.done} size="xs" />
            )
          ) : null}
        </span>
        <span className="mt-3 block min-w-0">
          <span className="list-tile-title">{title}</span>
          {meta ? <span className="mt-0.5 line-clamp-2 text-xs font-medium leading-snug text-white/85">{meta}</span> : null}
        </span>
      </button>
    </li>
  )
}

export function AddTile({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="list-tile-add">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-larder-100 text-larder-700 dark:bg-larder-800 dark:text-larder-200">
          <Plus className="h-5 w-5" aria-hidden />
        </span>
        <span className="mt-2 text-sm font-semibold">{label}</span>
      </button>
    </li>
  )
}

/** "3 of 8" / "All done" / "Empty": the line under a list tile. */
export function progressLabel(total: number, done: number): string {
  if (total === 0) return 'Nothing on it yet'
  if (done === total) return 'All done'
  const left = total - done
  return `${left} to get`
}

/** A bottom sheet holding a grid of tiles. */
export function TileSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
}) {
  useScrollLock(open)
  const sheet = useSheet(open, onClose)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') sheet.close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!sheet.mounted) return null
  const titleId = `tile-sheet-${title.replace(/\W+/g, '-').toLowerCase()}`

  return (
    <div className="sheet-frame safe-x fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Close"
        className={`animate-backdrop-in absolute inset-0 bg-black/40 ${sheet.backdropClass}`}
        onClick={sheet.close}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`safe-bottom animate-sheet-in scroll-y relative max-h-[calc(var(--app-height,100dvh)-0.75rem)] w-full max-w-lg rounded-t-3xl bg-white p-4 shadow-2xl min-[380px]:p-5 sm:m-3 sm:max-h-[calc(var(--app-height,100dvh)-2rem)] sm:max-w-2xl sm:rounded-2xl dark:bg-larder-900 ${sheet.panelClass}`}
        style={sheet.panelStyle}
      >
        <SheetGrabber {...sheet.grabber} />
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-larder-950 dark:text-larder-50">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-sm text-larder-600 dark:text-larder-400">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={sheet.close}
            className="tap -mr-2 -mt-1 shrink-0 rounded-xl text-larder-500"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {/* Children get the sheet's own close, so picking a tile animates out. */}
        <TileSheetContext close={sheet.close}>{children}</TileSheetContext>
      </div>
    </div>
  )
}

const CloseContext = createContext<() => void>(() => {})
function TileSheetContext({ close, children }: { close: () => void; children: ReactNode }) {
  return <CloseContext.Provider value={close}>{children}</CloseContext.Provider>
}
/** Close the surrounding TileSheet with its exit animation. */
export function useCloseTileSheet(): () => void {
  return useContext(CloseContext)
}
