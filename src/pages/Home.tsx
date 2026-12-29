import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { BARBERS, HOURS, SERVICES, SHOP, rand } from '../../shared/shop.ts'
import { hhmm, nowSA, weekday } from '../../shared/time.ts'
import { BookButton, Footer, Header } from '../components/Chrome.tsx'
import { BARBER_IMG, SERVICE_IMG } from '../lib/images.ts'
import { useScrollFx } from '../lib/motion.ts'
import { Link } from '../lib/router.tsx'

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']


const GALLERY = [
  { src: '/img/g-floor.webp', caption: 'The floor before the first cut', wide: true },
  { src: '/img/g-pomp.webp', caption: 'Finishing a high fade' },
  { src: '/img/g-tools.webp', caption: 'Clippers, shears and a straight razor', wide: true },
  { src: '/img/g-cut.webp', caption: 'A mid taper, cut by hand' },
  { src: '/img/g-chairs.webp', caption: 'Chairs ready for Saturday', wide: true },
]

const STATEMENT =
  'Students between lectures, suits on lunch, regulars who have sat in our chairs since day one. Everyone gets the same thing here: a sharp cut, on time, from a barber who remembers how you like it.'

/**
 * Where the shop stands right now, in Johannesburg time. While open it also gives today's
 * hours and how far through them we are, for the little hours ruler next to the text.
 */
function openStatus() {
  const { date, minute } = nowSA()
  const today = weekday(date)
  const h = HOURS[today]
  if (h && minute >= h[0] && minute < h[1]) {
    return { open: true, text: `Open till ${hhmm(h[1])}`, from: hhmm(h[0]).slice(0, 2), to: hhmm(h[1]).slice(0, 2), at: (minute - h[0]) / (h[1] - h[0]) }
  }
  const closed = (text: string) => ({ open: false, text, from: '', to: '', at: 0 })
  if (h && minute < h[0]) return closed(`Closed, opens at ${hhmm(h[0])}`)
  for (let i = 1; i <= 7; i++) {
    const d = (today + i) % 7
    const next = HOURS[d]
    if (next) return closed(`Closed, opens ${i === 1 ? 'tomorrow' : DAY_NAMES[d]} at ${hhmm(next[0])}`)
  }
  return closed('Closed')
}

/** Re-reads the status every 30 seconds, so the pill turns over at opening and closing time. */
function useOpenStatus() {
  const [status, setStatus] = useState(openStatus)
  useEffect(() => {
    const t = setInterval(() => setStatus(openStatus()), 30_000)
    return () => clearInterval(t)
  }, [])
  return status
}

/** [1,2,3,4,5] → "Mon–Fri"; [1,3,4,5,6] → "Mon, Wed–Sat" */
function dayRange(days: number[]) {
  const runs: number[][] = []
  for (const d of [...days].sort()) {
    const last = runs.at(-1)
    if (last && d === last.at(-1)! + 1) last.push(d)
    else runs.push([d])
  }
  return runs.map((r) => (r.length > 2 ? `${SHORT[r[0]]}–${SHORT[r.at(-1)!]}` : r.map((d) => SHORT[d]).join(', '))).join(', ')
}

/** Splits a word into letters that rise in one after another. */
function Letters({ text, from = 0 }: { text: string; from?: number }) {
  return (
    <span className="line" aria-hidden="true">
      {[...text].map((c, i) => (
        <span key={i} className="char" style={{ '--i': from + i } as CSSProperties}>
          {c === ' ' ? '\u00a0' : c}
        </span>
      ))}
    </span>
  )
}

const v = (vars: Record<string, string | number>) => vars as CSSProperties

export function Home() {
  useScrollFx()
  const status = useOpenStatus()
  const today = weekday(nowSA().date)
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${SHOP.street}, ${SHOP.area}`)}`
  const words = STATEMENT.split(' ')

  // The menu's floating photo follows the pointer, eased so it trails slightly behind.
  const [active, setActive] = useState<string | null>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const target = useRef({ x: 0, y: 0 })
  const pos = useRef({ x: 0, y: 0 })
  const raf = useRef(0)
  const follow = () => {
    const p = pos.current
    const t = target.current
    p.x += (t.x - p.x) * 0.16
    p.y += (t.y - p.y) * 0.16
    previewRef.current?.style.setProperty('transform', `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`)
    raf.current = Math.abs(t.x - p.x) + Math.abs(t.y - p.y) > 0.5 ? requestAnimationFrame(follow) : 0
  }
  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return
    const box = e.currentTarget.getBoundingClientRect()
    target.current = { x: e.clientX - box.left, y: e.clientY - box.top }
    if (!active) pos.current = { ...target.current }
    if (!raf.current) raf.current = requestAnimationFrame(follow)
  }

  return (
    <>
      <Header overlay />
      <main className="home">
        <section className="hero" data-fx="top">
          <div className="hero-media" aria-hidden="true">
            <picture>
              <source media="(max-width: 700px)" srcSet="/img/hero-sm.webp" />
              <img decoding="async" src="/img/hero.webp" alt="" fetchPriority="high" />
            </picture>
          </div>
          <div className="wrap hero-in">
            <div className="hero-meta">
              <p className="status">
                <span className="status-text">{status.text}</span>
                {status.open && (
                  <span className="ruler" aria-hidden="true" style={v({ '--at': status.at.toFixed(3) })}>
                    <span>{status.from}</span>
                    <span className="ruler-line" />
                    <span>{status.to}</span>
                  </span>
                )}
              </p>
              <p className="hero-where">
                <span className="hero-since">Since 2019</span> · {SHOP.street}, Brakpan
              </p>
            </div>
            <h1 className="hero-title" aria-label={SHOP.name}>
              <Letters text="The Lineup" />
              <Letters text="Lab" from={10} />
            </h1>
            <div className="hero-foot">
              <p className="hero-lede">
                {SHOP.tagline}. Pick your cut, pick your barber and book a chair in under a minute. No calls, no waiting on the bench.
              </p>
              <div className="hero-cta">
                <BookButton large />
                <Link href="/#services" className="btn btn-lg btn-dark">
                  See prices
                </Link>
              </div>
            </div>
          </div>
          <span className="scroll-cue" aria-hidden="true">
            Scroll
          </span>
        </section>

        <div className="ribbons" data-fx="view" aria-hidden="true">
          <div className="ribbon ribbon-ink">
            <div className="ribbon-track">
              {[0, 1, 2].map((k) => (
                <span key={k}>
                  {['Book online', 'Walk-ins welcome', 'Brakpan', 'Tue to Sat with Sipho', 'Hot towel finish'].map((w) => (
                    <span key={w}>
                      {w}
                      <i />
                    </span>
                  ))}
                </span>
              ))}
            </div>
          </div>
          <div className="ribbon ribbon-red">
            <div className="ribbon-track">
              {[0, 1].map((k) => (
                <span key={k}>
                  {SERVICES.map((s) => (
                    <span key={s.id}>
                      {s.name}
                      <i />
                    </span>
                  ))}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="light">
        <section className="statement wrap" aria-label="About the shop">
          <p className="kicker" data-reveal>
            The shop
          </p>
          <div className="statement-grid">
            <p className="statement-text" data-fx="view">
              {words.map((w, i) => (
                <span key={i} style={v({ '--t': (0.12 + (0.38 * i) / words.length).toFixed(3) })}>
                  {w}{' '}
                </span>
              ))}
            </p>
            <figure className="statement-img" data-fx="view">
              <img decoding="async" src="/img/craft.webp" alt="A barber shaping a client's curls with a pick" loading="lazy" />
            </figure>
          </div>
          <dl className="facts" data-fx="view">
            {[
              ['3', 'barbers, six days a week'],
              ['8', 'cuts on the menu, from R60'],
              ['60s', 'to book online, day or night'],
            ].map(([n, label], i) => (
              <div key={n} data-reveal style={v({ '--d': `${i * 90}ms` })}>
                <dt>{n}</dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="services" id="services" aria-labelledby="services-h" onPointerMove={onMove} onPointerLeave={() => setActive(null)}>
          <div className="wrap">
            <header className="sec-head" data-fx="view">
              <h2 id="services-h" data-reveal>
                The menu <em>eight cuts</em>
              </h2>
              <p data-reveal>Pay at the shop, cash or card. Every cut finishes with a hot towel and a line-up.</p>
            </header>
            <ul className="menu">
              {SERVICES.map((s, i) => (
                <li key={s.id} data-reveal style={v({ '--d': `${(i % 4) * 60}ms` })}>
                  <Link
                    href={`/book?service=${s.id}`}
                    className="menu-row"
                    onPointerEnter={() => setActive(s.id)}
                    onFocus={() => setActive(s.id)}
                    onBlur={() => setActive(null)}
                  >
                    <span className="menu-n">{String(i + 1).padStart(2, '0')}</span>
                    <img decoding="async" className="menu-thumb" src={SERVICE_IMG[s.id]} alt="" loading="lazy" />
                    <span className="menu-name">{s.name}</span>
                    <span className="menu-blurb">{s.blurb}</span>
                    <span className="menu-meta">{s.minutes} min</span>
                    <span className="menu-price">{rand(s.price)}</span>
                    <span className="menu-go" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="20" height="20">
                        <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className={`preview ${active ? 'on' : ''}`} ref={previewRef} aria-hidden="true">
            <div className="preview-in">
              {SERVICES.map((s) => (
                <img decoding="async" key={s.id} src={SERVICE_IMG[s.id]} alt="" loading="lazy" className={active === s.id ? 'on' : ''} />
              ))}
            </div>
          </div>
        </section>
        </div>

        <section className="gallery" data-fx="pin" aria-label="Inside the shop">
          <div className="gallery-pin">
            <div className="gallery-track" data-track>
              <div className="gallery-title">
                <h2>
                  Inside
                  <br />
                  the shop
                </h2>
                <p>Keep scrolling</p>
              </div>
              {GALLERY.map((g) => (
                <figure key={g.src} className={`shot ${g.wide ? 'wide' : ''}`}>
                  <div className="shot-img">
                    <img decoding="async" src={g.src} alt={g.caption} loading="lazy" />
                  </div>
                  <figcaption>{g.caption}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="barbers-sec light" id="barbers" aria-labelledby="barbers-h">
          <div className="wrap">
            <header className="sec-head" data-fx="view">
              <h2 id="barbers-h" data-reveal>
                The barbers <em>three chairs</em>
              </h2>
              <p data-reveal>Book someone you know, or take whoever's free first.</p>
            </header>
            <ul className="barbers" data-fx="view">
              {BARBERS.map((b, i) => (
                <li key={b.id} className="barber" data-reveal style={v({ '--d': `${i * 110}ms` })}>
                  <Link href={`/book?barber=${b.id}`} className="barber-link">
                    <div className="barber-img" data-fx="view">
                      <img decoding="async" src={BARBER_IMG[b.id]} alt="" loading="lazy" />
                      <span className="barber-days">{dayRange(b.days)}</span>
                    </div>
                    <div className="barber-body">
                      <h3>{b.name}</h3>
                      <p className="barber-role">{b.role}</p>
                      <p className="barber-bio">{b.bio}.</p>
                      <span className="text-link">Book with {b.name}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="visit-sec" id="visit" aria-labelledby="visit-h" data-fx="view">
          <div className="visit-bg" aria-hidden="true">
            <img decoding="async" src="/img/visit.webp" alt="" loading="lazy" />
          </div>
          <div className="wrap visit">
            <div data-reveal>
              <h2 id="visit-h">
                Come <em>through</em>
              </h2>
              <address className="visit-address">
                {SHOP.street}
                <br />
                {SHOP.area}
              </address>
              <a className="btn btn-dark" href={mapUrl} target="_blank" rel="noreferrer">
                Open in Maps
              </a>
              <p className="visit-note">On the main road in the Brakpan CBD. Street parking right outside.</p>
            </div>
            <div className="hours-card" data-reveal style={v({ '--d': '120ms' })}>
              <h3>Opening hours</h3>
              <table className="hours">
                <caption className="sr-only">Opening hours</caption>
                <tbody>
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                    const h = HOURS[d]
                    return (
                      <tr key={d} className={d === today ? 'today' : ''}>
                        <th scope="row">
                          {DAY_NAMES[d]}
                          {d === today && (
                            <span className="today-tag">
                              <span className="sr-only">, </span>today
                            </span>
                          )}
                        </th>
                        <td>{h ? `${hhmm(h[0])} – ${hhmm(h[1])}` : 'Closed'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="finale" data-fx="view">
          <div className="finale-img" aria-hidden="true">
            <img decoding="async" src="/img/gold.webp" alt="" loading="lazy" />
          </div>
          <div className="finale-in wrap">
            <h2>
              Take
              <br />a seat
            </h2>
            <p>
              Your chair is waiting. Pick a time that suits you and we'll have it ready.
            </p>
            <BookButton large />
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
