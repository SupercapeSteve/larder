import { forwardRef, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { Link as RouterLink, useLocation, useNavigate, useResolvedPath, type LinkProps } from 'react-router-dom'
import { directionBetween, markViewTransition, supportsViewTransitions } from '@/lib/navDepth'

/**
 * Router link that animates the whole screen like iOS: the new screen slides
 * over from the right going deeper, and the old one slides off to the right
 * coming back. Direction goes on <html data-nav> for the CSS in index.css.
 *
 * The view transition is started here rather than through the router's own
 * option, which nested <Routes> silently drop. Browser back and Safari's edge
 * swipe never come through here, so they keep their native animation only.
 */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ onClick, ...props }, ref) {
  const location = useLocation()
  const navigate = useNavigate()
  const target = useResolvedPath(props.to)

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    if (event.defaultPrevented || !supportsViewTransitions) return
    if (event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return
    if ((props.target && props.target !== '_self') || props.reloadDocument) return
    if (target.pathname === location.pathname && target.search === location.search) return

    event.preventDefault()
    document.documentElement.dataset.nav = directionBetween(location.pathname, target.pathname)
    markViewTransition()
    document.startViewTransition(() => {
      flushSync(() => navigate(props.to, { replace: props.replace, state: props.state }))
    })
  }

  return <RouterLink ref={ref} onClick={handleClick} {...props} />
})

/** navigate() with the same screen animation as Link, for buttons and tiles. */
export function useTransitionNavigate(): (to: string, options?: { replace?: boolean }) => void {
  const location = useLocation()
  const navigate = useNavigate()
  return (to, options) => {
    const pathname = to.split('?')[0]
    if (!supportsViewTransitions) {
      navigate(to, options)
      return
    }
    document.documentElement.dataset.nav = directionBetween(location.pathname, pathname)
    markViewTransition()
    document.startViewTransition(() => {
      flushSync(() => navigate(to, options))
    })
  }
}
