import Lenis from 'lenis'
import { useEffect } from 'react'

/**
 * Scroll motion for the whole site, in three small pieces:
 * - Lenis gives the page its weighted, smooth scroll.
 * - [data-reveal] elements get `.in` the first time they come into view.
 * - [data-fx] elements get a `--p` custom property, their scroll progress from 0 to 1,
 *   which the CSS turns into parallax, scrubbed text and clip reveals.
 *     data-fx="view"   0 as the top enters the bottom of the screen, 1 as the bottom leaves the top
 *     data-fx="top"    0 at the top of the page, 1 once the element has scrolled out of view
 *     data-fx="pin"    0 to 1 while a tall section with a sticky child is pinned; a child
 *                      [data-track] is moved sideways by the width it overflows by
 */

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

let lenis: Lenis | null = null

export function startSmoothScroll() {
  if (lenis || reducedMotion()) return
  // lerp is how much of the remaining distance each frame covers: higher follows the wheel more tightly.
  lenis = new Lenis({ lerp: 0.17, anchors: { duration: 0.9 }, autoRaf: true })
}

/** Jump to the top without the smooth glide: used when the page changes. */
export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
  else window.scrollTo({ top: 0 })
}

export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: 0, duration: 0.9 })
  else el.scrollIntoView()
}

const clamp = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n)

export function useScrollFx() {
  useEffect(() => {
    const reveals = [...document.querySelectorAll<HTMLElement>('[data-reveal]')]
    if (reducedMotion()) {
      reveals.forEach((el) => el.classList.add('in'))
      return
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          e.target.classList.add('in')
          io.unobserve(e.target)
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    reveals.forEach((el) => io.observe(el))

    const fx = [...document.querySelectorAll<HTMLElement>('[data-fx]')]
    let raf = 0

    // A pinned section is as tall as its track is wide, so a full vertical scroll moves it end to end.
    const size = () => {
      for (const el of fx) {
        if (el.dataset.fx !== 'pin') continue
        const track = el.querySelector<HTMLElement>('[data-track]')
        if (!track) continue
        const over = Math.max(0, track.scrollWidth - window.innerWidth)
        el.style.height = `${over + window.innerHeight}px`
        el.dataset.over = String(over)
      }
    }

    const tick = () => {
      raf = 0
      const vh = window.innerHeight
      for (const el of fx) {
        const r = el.getBoundingClientRect()
        if (r.bottom < -vh || r.top > vh * 2) continue
        const mode = el.dataset.fx
        let p: number
        if (mode === 'top') p = clamp(-r.top / r.height)
        else if (mode === 'pin') {
          p = clamp(-r.top / Math.max(1, r.height - vh))
          const track = el.querySelector<HTMLElement>('[data-track]')
          if (track) track.style.transform = `translate3d(${(-Number(el.dataset.over ?? 0) * p).toFixed(1)}px,0,0)`
        } else p = clamp((vh - r.top) / (vh + r.height))
        el.style.setProperty('--p', p.toFixed(4))
      }
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const onResize = () => {
      size()
      onScroll()
    }

    size()
    tick()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    // Images change the layout as they load; measure again once they have.
    window.addEventListener('load', onResize)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('load', onResize)
    }
  }, [])
}
