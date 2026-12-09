import { useState, type ReactNode } from 'react'
import { Lightbulb, X } from 'lucide-react'
import { readLocal, writeLocal } from '@/lib/storage'

/**
 * A one-time hint. Once dismissed (✕ or "Got it") it never shows again on
 * this device.
 */
export function Tip({ id, children }: { id: string; children: ReactNode }) {
  const key = `larder.tip.${id}`
  const [hidden, setHidden] = useState(() => readLocal(key) === '1')
  if (hidden) return null
  const dismiss = () => {
    writeLocal(key, '1')
    setHidden(true)
  }
  return (
    <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-300/60 bg-amber-50 px-3.5 py-3 text-sm text-amber-950 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100">
      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden />
      <div className="min-w-0 flex-1 leading-snug">
        {children}
        <button type="button" onClick={dismiss} className="mt-1.5 block text-xs font-semibold text-amber-700 dark:text-amber-300">
          Got it
        </button>
      </div>
      <button type="button" onClick={dismiss} className="-m-1 rounded-lg p-1 text-amber-600/70" aria-label="Dismiss tip">
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}
