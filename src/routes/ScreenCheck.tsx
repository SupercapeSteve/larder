import { useEffect, useState } from 'react'
import { Link } from '@/components/Link'

/**
 * Screen check: shows what this device reports about its screen, for chasing
 * the strip some installed iPhone apps leave along the bottom.
 *
 * While open, the page background is magenta and two bars run the full screen
 * height: green is position: fixed, orange is not (the app's fixed frame is
 * switched off on this page). A screenshot tells which, if either, can paint
 * into the strip.
 */
function measure(css: string): number {
  const probe = document.createElement('div')
  probe.style.cssText = `position:absolute;visibility:hidden;width:1px;${css}`
  document.body.appendChild(probe)
  const rect = probe.getBoundingClientRect()
  const style = getComputedStyle(probe)
  const value = css.startsWith('padding') ? parseFloat(style.paddingTop) : rect.height
  probe.remove()
  return Math.round(value)
}

function readings(): [string, string][] {
  const ua = navigator.userAgent
  const ios = ua.match(/OS (\d+)_(\d+)/)
  return [
    ['iOS', ios ? `${ios[1]}.${ios[2]}` : 'not iOS'],
    ['Installed app', String((navigator as Navigator & { standalone?: boolean }).standalone === true)],
    ['screen', `${screen.width} x ${screen.height}`],
    ['innerHeight', String(window.innerHeight)],
    ['visualViewport', String(Math.round(window.visualViewport?.height ?? 0))],
    ['app height', document.documentElement.style.getPropertyValue('--app-height') || 'unset'],
    ['100vh / lvh', `${measure('height:100vh')} / ${measure('height:100lvh')}`],
    ['100dvh / svh', `${measure('height:100dvh')} / ${measure('height:100svh')}`],
    ['safe top / bottom', `${measure('padding-top:env(safe-area-inset-top)')} / ${measure('padding-top:env(safe-area-inset-bottom)')}`],
    ['devicePixelRatio', String(window.devicePixelRatio)],
  ]
}

export function ScreenCheck() {
  const [rows, setRows] = useState<[string, string][]>([])

  useEffect(() => {
    document.documentElement.classList.add('screen-check')
    const update = () => setRows(readings())
    update()
    const late = window.setTimeout(update, 600)
    window.addEventListener('resize', update)
    return () => {
      document.documentElement.classList.remove('screen-check')
      window.clearTimeout(late)
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    <>
      <div aria-hidden className="fixed left-0 top-0 z-10 w-6 bg-green-500" style={{ height: screen.height }} />
      <div aria-hidden className="absolute right-0 top-0 z-10 w-6 bg-orange-500" style={{ height: screen.height }} />
      <div className="safe-top px-10 pb-6 text-white">
        <h1 className="mt-4 text-xl font-bold">Screen check</h1>
        <p className="mt-1 text-sm text-white/85">
          Take a screenshot of this whole screen and send it over. Green bar: fixed. Orange bar: not fixed.
        </p>
        <dl className="mt-4 space-y-1 rounded-xl bg-black/60 p-3 font-mono text-[13px]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3">
              <dt className="text-white/70">{k}</dt>
              <dd className="text-right">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 break-all font-mono text-[10px] text-white/70">{navigator.userAgent}</p>
        <Link to="/account" className="mt-4 inline-block rounded-xl bg-black/60 px-4 py-2 text-sm font-semibold">
          Back to settings
        </Link>
      </div>
    </>
  )
}
