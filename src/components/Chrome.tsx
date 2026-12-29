import { useEffect, useId, useRef, useState } from 'react'
import { HOURS, SHOP } from '../../shared/shop.ts'
import { reducedMotion } from '../lib/motion.ts'
import { Link } from '../lib/router.tsx'

/**
 * The booking button. On hover a darker red fills it from the left, the label rolls up
 * to a fresh copy of itself.
 */
export function BookButton({ label = 'Book a chair', large = false, small = false, ghost = false }: { label?: string; large?: boolean; small?: boolean; ghost?: boolean }) {
  const cls = ['btn', 'btn-book', large && 'btn-lg', small && 'btn-sm', ghost && 'btn-ghost'].filter(Boolean).join(' ')
  return (
    <Link href="/book" className={cls}>
      <span className="roll" data-text={label}>
        <span>{label}</span>
      </span>
    </Link>
  )
}

/** The mark: a double-edged razor blade, tilted, its two cutting edges in red. */
export function Mark({ size = 32 }: { size?: number }) {
  const id = `blade-${useId().replace(/:/g, '')}`
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <mask id={id}>
          <path d="M12 20H52a2 2 0 0 1 2 2V29l-3.2 3 3.2 3V42a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V35l3.2-3-3.2-3V22a2 2 0 0 1 2-2Z" fill="#fff" />
          <g fill="#000">
              <rect x="17" y="30.6" width="30" height="2.8" rx="1.4" />
              <circle cx="32" cy="32" r="3.8" />
              <rect x="18.5" y="29.6" width="5" height="4.8" rx="2.4" />
              <rect x="40.5" y="29.6" width="5" height="4.8" rx="2.4" />
          </g>
        </mask>
      </defs>
      <rect width="64" height="64" rx="16" fill="#141210" />
      <g transform="rotate(-35 32 32) translate(32 32) scale(1.14) translate(-32 -32)">
        <g mask={`url(#${id})`}>
          <rect x="8" y="18" width="48" height="28" fill="#f3eee6" />
          <path d="M13 23.5H51M13 40.5H51" stroke="#d9352a" strokeWidth="1.6" />
        </g>
      </g>
    </svg>
  )
}

/**
 * On the home page the header floats over the photo: clear at the top, solid once you scroll,
 * tucked away while you scroll down and back as soon as you scroll up.
 */
function useOverlay(on: boolean) {
  const [state, setState] = useState({ solid: false, hidden: false })
  useEffect(() => {
    if (!on) return
    let last = window.scrollY
    let raf = 0
    const read = () => {
      raf = 0
      const y = window.scrollY
      const hidden = y > 480 && y > last + 2 ? true : y < last - 2 || y <= 480 ? false : null
      last = y
      setState((s) => {
        const next = { solid: y > 40, hidden: hidden ?? s.hidden }
        return next.solid === s.solid && next.hidden === s.hidden ? s : next
      })
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read)
    }
    read()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
    }
  }, [on])
  return state
}

export function Header({ minimal = false, overlay = false }: { minimal?: boolean; overlay?: boolean }) {
  const { solid, hidden } = useOverlay(overlay)
  const cls = ['top', overlay && 'is-overlay', overlay && solid && 'is-solid', overlay && hidden && 'is-hidden'].filter(Boolean).join(' ')
  return (
    <header className={cls}>
      <div className="wrap top-in">
        <Link href="/" className="brand" aria-label={`${SHOP.name} home`}>
          <Mark />
          <span>{SHOP.name}</span>
        </Link>
        {!minimal && (
          <nav className="nav" aria-label="Sections">
            <Link href="/#services">Prices</Link>
            <Link href="/#barbers">Barbers</Link>
            <Link href="/#visit">Visit</Link>
            <Link href="/booking">My booking</Link>
          </nav>
        )}
        {minimal ? (
          <Link href="/booking" className="top-link">
            My booking
          </Link>
        ) : (
          <BookButton small label="Book now" />
        )}
      </div>
    </header>
  )
}

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** Opening hours grouped into runs of days with the same times, like "Mon – Fri 09:00 – 18:00". */
function hourRuns() {
  const runs: { from: number; to: number; text: string }[] = []
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const h = HOURS[d]
    const text = h ? `${hm(h[0])} – ${hm(h[1])}` : 'Closed'
    const last = runs[runs.length - 1]
    if (last && last.text === text) last.to = d
    else runs.push({ from: d, to: d, text })
  }
  return runs.map((r) => ({ days: r.from === r.to ? DAY[r.from] : `${DAY[r.from]} – ${DAY[r.to]}`, text: r.text }))
}

/**
 * The footer is uncovered as the page ends: its photo drifts slowly, the content slides out
 * from under the section above, and the wordmark rises from the bottom edge.
 * --f is how much of the footer is in view, from 0 to 1. Without motion it stays at 1.
 */
export function Footer() {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || reducedMotion()) return
    let raf = 0
    const tick = () => {
      raf = 0
      const vh = window.innerHeight
      const r = el.getBoundingClientRect()
      if (r.top > vh) return
      const f = Math.min(1, Math.max(0, (vh - r.top) / Math.min(r.height, vh)))
      el.style.setProperty('--f', f.toFixed(4))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }
    tick()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <footer className="foot" ref={ref}>
      <div className="foot-bg" aria-hidden="true">
        <img src="/img/g-chairs.webp" alt="" loading="lazy" decoding="async" />
      </div>

      <div className="wrap foot-in">
        <div className="foot-top">
          <div className="foot-brand">
            <Mark size={44} />
            <div>
              <b>{SHOP.name}</b>
              <span>{SHOP.tagline}</span>
            </div>
          </div>
          <BookButton />
        </div>

        <div className="foot-cols">
          <div>
            <h2>Visit</h2>
            <p>
              {SHOP.street}
              <br />
              {SHOP.area}
            </p>
          </div>
          <div>
            <h2>Hours</h2>
            <dl className="foot-hours">
              {hourRuns().map((r) => (
                <div key={r.days}>
                  <dt>{r.days}</dt>
                  <dd>{r.text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <nav aria-label="Footer">
            <h2>Bookings</h2>
            <ul>
              <li>
                <Link href="/book">Book a chair</Link>
              </li>
              <li>
                <Link href="/booking">Manage a booking</Link>
              </li>
              <li>
                <Link href="/admin">Barber login</Link>
              </li>
            </ul>
          </nav>
          <div>
            <h2>The project</h2>
            <ul>
              <li>
                <a href="https://github.com/WanadeBotman/lineup-lab">Source on GitHub</a>
              </li>
              <li>
                <a href="https://unsplash.com/license" target="_blank" rel="noreferrer">
                  Photos from Unsplash
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="wrap foot-note">
        <p>
          {SHOP.name} is a made-up shop: a portfolio project by Wanade Botman. The booking system is real, but nobody will be there to cut your
          hair. The photos show other shops.
        </p>
        <p>© {new Date().getFullYear()}</p>
      </div>

      <div className="foot-word" aria-hidden="true">
        <span>{SHOP.name}</span>
      </div>
    </footer>
  )
}

/** A dimmed photo behind the inner pages, fading into the background colour. */
export function Backdrop({ src }: { src: string }) {
  return (
    <div className="backdrop" aria-hidden="true">
      <img decoding="async" src={src} alt="" />
    </div>
  )
}
