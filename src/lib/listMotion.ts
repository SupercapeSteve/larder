import autoAnimate, { type AnimationController } from '@formkit/auto-animate'

/**
 * Rows slide into place when items are added, ticked, restored or re-sorted,
 * instead of the list jumping. One controller per list element; reduced
 * motion is respected by auto-animate itself.
 */
const controllers = new Map<HTMLElement, AnimationController>()
let paused = false

export function animateList(el: HTMLElement | null): void {
  if (!el || controllers.has(el)) return
  for (const known of controllers.keys()) if (!known.isConnected) controllers.delete(known)
  const controller = autoAnimate(el, { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
  if (paused) controller.disable()
  controllers.set(el, controller)
}

/** Search and quick views re-filter on every keystroke: don't animate that. */
export function pauseListMotion(pause: boolean): void {
  paused = pause
  for (const controller of controllers.values()) {
    if (pause) controller.disable()
    else controller.enable()
  }
}
