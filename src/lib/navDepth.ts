// How deep a screen sits. Navigation direction comes from this rather than
// from history: the header back arrows are links (a PUSH), but going
// list -> settings -> aisles and back should still move the way iOS does.
const DEPTH: [RegExp, number][] = [
  [/^\/siri-guide$/, 4],
  [/^\/h\/[^/]+\/(aisles|siri)$/, 3],
  [/^\/patch-notes$/, 3],
  [/^\/h\/[^/]+\/household$/, 2],
  [/^\/(account|households)$/, 2],
  // The tiles sit above every list: opening a list goes deeper.
  [/^\/h\/[^/]+\/lists$/, 0],
]

export const depthOf = (path: string) => DEPTH.find(([re]) => re.test(path))?.[1] ?? 1

export type NavDirection = 'forward' | 'back' | 'fade'

export function directionBetween(from: string, to: string): NavDirection {
  const a = depthOf(from)
  const b = depthOf(to)
  return b > a ? 'forward' : b < a ? 'back' : 'fade'
}

/** True where the browser can animate between whole screens (Safari 18+, Chrome). */
export const supportsViewTransitions = typeof document !== 'undefined' && 'startViewTransition' in document

let viewTransitionAt = 0
/** Set by Link just before a view-transition navigation, so AppShell doesn't animate on top. */
export function markViewTransition(): void {
  viewTransitionAt = Date.now()
}
export function recentViewTransition(): boolean {
  return Date.now() - viewTransitionAt < 1500
}
