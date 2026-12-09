import { useEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// ── Screen transitions ─────────────────────────────────────────────────────
// Direction comes from how deep a screen sits, not from history: the header
// back arrows are links (a PUSH), but going list → settings → aisles and back
// should still slide the way iOS does.
const DEPTH: [RegExp, number][] = [
  [/^\/siri-guide$/, 4],
  [/^\/h\/[^/]+\/(aisles|siri)$/, 3],
  [/^\/patch-notes$/, 3],
  [/^\/h\/[^/]+\/household$/, 2],
  [/^\/(account|households)$/, 2],
]
const depthOf = (path: string) => DEPTH.find(([re]) => re.test(path))?.[1] ?? 1

type ScreenMotion = 'screen-forward' | 'screen-back' | 'screen-fade' | ''
const motionByKey = new Map<string, ScreenMotion>()
const shownKeys = new Set<string>()
let lastDepth: number | null = null

function motionFor(key: string, path: string, pop: boolean): ScreenMotion {
  // A screen that has already appeared (e.g. its skeleton, now swapped for
  // content) doesn't slide in a second time.
  if (shownKeys.has(key)) return ''
  const known = motionByKey.get(key)
  if (known !== undefined) return known
  const depth = depthOf(path)
  let motion: ScreenMotion = 'screen-fade'
  // Browser back/forward and Safari's edge swipe already animate natively;
  // sliding again on top would double it, so those only fade.
  if (!pop && lastDepth !== null && depth !== lastDepth) motion = depth > lastDepth ? 'screen-forward' : 'screen-back'
  lastDepth = depth
  motionByKey.set(key, motion)
  return motion
}

type AppShellProps = {
  /** Sticky header content — sits below the status bar in standalone mode. */
  header?: ReactNode
  /** Pinned footer, e.g. the add-item bar. Already clears the home indicator. */
  footer?: ReactNode
  /** Wider ceiling for multi-column screens on tablets, laptops and ultra-wides. */
  wide?: boolean
  children: ReactNode
}

/**
 * Universal page frame across every viewport ratio — from ultra-narrow watches
 * and folded cover screens (200–280px) to short landscape phones, square
 * foldables, tablets, and 21:9 / 32:9 desktop monitors.
 *
 * Safe-area handling lives here so no screen has to remember it. Without the
 * bottom inset the add-item bar sits underneath the iOS home indicator; without
 * `safe-x` landscape notches clip the left/right edges.
 */
export function AppShell({ header, footer, wide = false, children }: AppShellProps) {
  const location = useLocation()
  const pop = useNavigationType() === 'POP'
  const mainRef = useRef<HTMLElement>(null)
  const motion = motionFor(location.key, location.pathname, pop)

  useEffect(() => {
    shownKeys.add(location.key)
  }, [location.key])

  const widthClass = wide
    ? 'mx-auto w-full max-w-2xl px-3 min-[380px]:px-4 sm:px-6 lg:max-w-5xl lg:px-8 xl:max-w-6xl 2xl:max-w-7xl'
    : 'mx-auto w-full max-w-2xl px-3 min-[380px]:px-4 sm:px-6 lg:max-w-4xl lg:px-8'

  // Land at the top of each screen. Without this the scroll position carries
  // over from the previous route and a new page opens half way down.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  return (
    // #root is already sized to the visible area above the keyboard (see
    // src/lib/viewportFit.ts), so the footer simply sits at the bottom.
    <div className="flex h-full min-h-0 w-full flex-col bg-larder-50 dark:bg-larder-950">
      {header ? (
        <header className="shell-header safe-top safe-x sticky top-0 z-20 shrink-0 border-b border-larder-200 bg-larder-50/85 backdrop-blur-xl dark:border-larder-800 dark:bg-larder-950/85">
          <div className={widthClass}>{header}</div>
        </header>
      ) : null}

      <main id="main" tabIndex={-1} ref={mainRef} className="scroll-y safe-x min-h-0 flex-1">
        {/* Keyed on the path so each screen fades in rather than snapping. */}
        <div key={location.pathname} className={`${motion} ${widthClass}`}>
          {children}
        </div>
      </main>

      {footer ? (
        <footer
          // shell-footer drops the home-indicator inset while the keyboard is
          // up, or the bar would float above the keys.
          className="shell-footer safe-x sticky bottom-0 z-20 shrink-0 border-t border-larder-200 bg-larder-50/95 backdrop-blur-xl dark:border-larder-800 dark:bg-larder-950/95"
        >
          <div className={`shell-footer-inner ${widthClass}`}>{footer}</div>
        </footer>
      ) : null}
    </div>
  )
}
