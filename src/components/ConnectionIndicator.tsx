import { useEffect, useState } from 'react'
import { CloudOff, Wifi } from 'lucide-react'
import type { ConnectionStatus } from '@/hooks/useRealtimeItems'

const LABELS: Record<ConnectionStatus, string> = {
  connecting: 'Connecting',
  connected: 'Live',
  reconnecting: 'Syncing',
  offline: 'Offline',
}

/** Reconnects usually finish in a moment; only say so if one drags on. */
const RECONNECT_GRACE_MS = 2000

export function ConnectionIndicator({ status: actual }: { status: ConnectionStatus }) {
  const [status, setStatus] = useState(actual)
  useEffect(() => {
    if (actual !== 'reconnecting') {
      setStatus(actual)
      return
    }
    const timer = window.setTimeout(() => setStatus('reconnecting'), RECONNECT_GRACE_MS)
    return () => window.clearTimeout(timer)
  }, [actual])
  const label = LABELS[status]

  if (status === 'connected') {
    return (
      <span
        className="mt-0.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
        title="Changes appear here as they happen"
      >
        <span className="relative flex h-1.5 w-1.5" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-50 [animation-duration:2.4s]" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
        </span>
        <span className="sr-only">Connection status: </span>
        {label}
      </span>
    )
  }

  const isOffline = status === 'offline'

  return (
    <span
      role="status"
      className={`mt-0.5 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        isOffline
          ? 'bg-amber-500/10 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300'
          : 'bg-larder-500/10 text-larder-600 dark:text-larder-300'
      }`}
    >
      {isOffline ? (
        <CloudOff className="h-3 w-3" aria-hidden />
      ) : status === 'reconnecting' ? (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-larder-400" aria-hidden />
      ) : (
        <Wifi className="h-3 w-3" aria-hidden />
      )}
      <span className="sr-only">Connection status: </span>
      {label}
    </span>
  )
}
