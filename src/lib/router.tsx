import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from 'react'
import { scrollToId, scrollToTop } from './motion.ts'

/** A tiny history router: enough for four pages without a dependency. */

const listeners = new Set<() => void>()

export function navigate(to: string, { replace = false } = {}) {
  if (replace) history.replaceState(null, '', to)
  else history.pushState(null, '', to)
  listeners.forEach((l) => l())
  if (!to.includes('#')) scrollToTop()
}

export function useLocation() {
  const read = () => ({ path: location.pathname.replace(/\/+$/, '') || '/', query: new URLSearchParams(location.search) })
  const [loc, setLoc] = useState(read)
  useEffect(() => {
    const update = () => setLoc(read())
    listeners.add(update)
    window.addEventListener('popstate', update)
    return () => {
      listeners.delete(update)
      window.removeEventListener('popstate', update)
    }
  }, [])
  return loc
}

/** An <a> that changes page without reloading. Hash-only links scroll as normal. */
export function Link({ href = '/', onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (!href.startsWith('/')) return
    const [path, hash] = href.split('#')
    if (hash && (path || '/') === location.pathname) return
    e.preventDefault()
    navigate(href)
    if (hash) requestAnimationFrame(() => scrollToId(hash))
  }
  return <a href={href} onClick={go} {...rest} />
}
