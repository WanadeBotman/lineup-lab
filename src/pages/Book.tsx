import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { cleanName, localPhone, normalisePhone } from '../../shared/booking.ts'
import { BARBERS, SERVICES, barberById, rand, serviceById } from '../../shared/shop.ts'
import { barbersOn, bookableDates, isOpen } from '../../shared/slots.ts'
import { dayNum, dayShort, monthShort, nowSA, prettyDate, toMin } from '../../shared/time.ts'
import { Backdrop, Header } from '../components/Chrome.tsx'
import { ApiError, book, getSlots, saveBooking, type PublicBooking, type SlotView } from '../lib/api.ts'
import { downloadICS } from '../lib/ics.ts'
import { BARBER_FACE, SERVICE_IMG } from '../lib/images.ts'
import { Link } from '../lib/router.tsx'

type Step = 1 | 2 | 3 | 4
const STEPS = ['Cut', 'Barber', 'Time', 'Details']

const canBook = (date: string, barber: string) => isOpen(date) && barbersOn(date, barber).length > 0

function firstDate(barber: string) {
  return bookableDates().find((d) => canBook(d, barber)) ?? bookableDates()[0]
}

function groups(slots: SlotView[]) {
  const g = { Morning: [] as SlotView[], Afternoon: [] as SlotView[], Evening: [] as SlotView[] }
  for (const s of slots) {
    const m = toMin(s.time)
    g[m < 720 ? 'Morning' : m < 1020 ? 'Afternoon' : 'Evening'].push(s)
  }
  return Object.entries(g).filter(([, list]) => list.length)
}

export function Book({ query }: { query: URLSearchParams }) {
  const pre = serviceById(query.get('service') ?? '')
  const preBarber = barberById(query.get('barber') ?? '')
  const [step, setStep] = useState<Step>(pre ? 2 : 1)
  const [serviceId, setServiceId] = useState(pre?.id ?? '')
  const [barberId, setBarberId] = useState(preBarber?.id ?? 'any')
  const [date, setDate] = useState(() => firstDate(preBarber?.id ?? 'any'))
  const [time, setTime] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [touched, setTouched] = useState(false)
  const [slots, setSlots] = useState<SlotView[] | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<PublicBooking | null>(null)
  const [reload, setReload] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const service = serviceById(serviceId)
  const barber = barberById(barberId)
  const dates = useMemo(() => bookableDates(), [])

  // Load free times whenever the date, cut or barber changes.
  useEffect(() => {
    if (step < 3 || !service) return
    const ctrl = new AbortController()
    setSlots(null)
    setNote('')
    getSlots(date, service.id, barberId, ctrl.signal)
      .then((r) => {
        setSlots(r.slots)
        setNote(r.note ?? '')
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return
        setSlots([])
        setNote(e instanceof ApiError ? e.message : 'Could not load times')
      })
    return () => ctrl.abort()
  }, [date, service, barberId, step, reload])

  // Move focus to the step heading so keyboard and screen reader users follow along.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [step, done])

  const go = (s: Step) => {
    setError('')
    setStep(s)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const pickBarber = (id: string) => {
    setBarberId(id)
    setTime('')
    if (!canBook(date, id)) setDate(firstDate(id))
    go(3)
  }

  const nameOk = cleanName(name)
  const phoneOk = normalisePhone(phone)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!service || !nameOk || !phoneOk || !time) return
    setSending(true)
    setError('')
    try {
      const b = await book({ serviceId: service.id, barberId, date, time, name: nameOk, phone: phoneOk })
      saveBooking({ code: b.code, phone: phoneOk, date: b.date, time: b.time, service: b.service })
      setDone(b)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Something went wrong. Try again'
      if (err instanceof ApiError && err.status === 409) {
        setTime('')
        setReload((n) => n + 1)
        setStep(3)
      }
      setError(msg)
    } finally {
      setSending(false)
    }
  }

  if (done) return <Confirmation b={done} phone={phoneOk ?? ''} headingRef={headingRef} />

  const isToday = date === nowSA().date

  return (
    <>
      <Header minimal />
      <Backdrop src="/img/book.webp" />
      <main className="book wrap">
        <ol className="steps" aria-label="Booking steps">
          {STEPS.map((label, i) => {
            const n = (i + 1) as Step
            const reachable = n < step || (n === 2 && service) || (n === 3 && service) || (n === 4 && service && time)
            return (
              <li key={label} className={n === step ? 'on' : n < step ? 'past' : ''} aria-current={n === step ? 'step' : undefined}>
                <button type="button" disabled={!reachable || n === step} onClick={() => go(n)}>
                  <span className="step-n">{n}</span>
                  <span className="step-label">{label}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="book-grid">
          <section className="book-main" aria-live="polite">
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}

            {step === 1 && (
              <>
                <h1 ref={headingRef} tabIndex={-1}>
                  What are we doing today?
                </h1>
                <ul className="choices">
                  {SERVICES.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className={`choice ${s.id === serviceId ? 'on' : ''}`}
                        aria-pressed={s.id === serviceId}
                        onClick={() => {
                          setServiceId(s.id)
                          setTime('')
                          go(2)
                        }}
                      >
                        <img decoding="async" className="choice-img" src={SERVICE_IMG[s.id]} alt="" loading="lazy" />
                        <span className="choice-main">
                          <b>{s.name}</b>
                          <span>{s.blurb}</span>
                        </span>
                        <span className="choice-side">
                          <b>{rand(s.price)}</b>
                          <span>{s.minutes} min</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {step === 2 && (
              <>
                <h1 ref={headingRef} tabIndex={-1}>
                  Who's cutting?
                </h1>
                <ul className="choices">
                  <li>
                    <button type="button" className={`choice ${barberId === 'any' ? 'on' : ''}`} aria-pressed={barberId === 'any'} onClick={() => pickBarber('any')}>
                      <span className="avatar any" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="22" height="22">
                          <circle cx="8" cy="9" r="3" />
                          <circle cx="16" cy="9" r="3" />
                          <path d="M2.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M10.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5" />
                        </svg>
                      </span>
                      <span className="choice-main">
                        <b>Anyone available</b>
                        <span>The most free times. We'll pick whoever's free</span>
                      </span>
                    </button>
                  </li>
                  {BARBERS.map((b) => (
                    <li key={b.id}>
                      <button type="button" className={`choice ${barberId === b.id ? 'on' : ''}`} aria-pressed={barberId === b.id} onClick={() => pickBarber(b.id)}>
                        <span className="avatar" aria-hidden="true">
                          {BARBER_FACE[b.id] ? <img src={BARBER_FACE[b.id]} alt="" loading="lazy" decoding="async" /> : b.name[0]}
                        </span>
                        <span className="choice-main">
                          <b>{b.name}</b>
                          <span>{b.bio}</span>
                        </span>
                        <span className="choice-side">
                          <span>{b.role}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {step === 3 && (
              <>
                <h1 ref={headingRef} tabIndex={-1}>
                  Pick a time
                </h1>
                <div className="dates" role="radiogroup" aria-label="Day">
                  {dates.map((d, i) => {
                    const ok = canBook(d, barberId)
                    return (
                      <button
                        key={d}
                        type="button"
                        role="radio"
                        aria-checked={d === date}
                        aria-label={`${prettyDate(d)}${ok ? '' : ', unavailable'}`}
                        className={`date ${d === date ? 'on' : ''}`}
                        disabled={!ok}
                        onClick={() => {
                          setDate(d)
                          setTime('')
                        }}
                      >
                        <span className="date-day">{i === 0 ? 'Today' : i === 1 ? 'Tmrw' : dayShort(d)}</span>
                        <span className="date-num">{dayNum(d)}</span>
                        <span className="date-mon">{ok ? monthShort(d) : isOpen(d) ? 'Off' : 'Closed'}</span>
                      </button>
                    )
                  })}
                </div>

                {slots === null ? (
                  <div className="times-skel" aria-label="Loading times">
                    {Array.from({ length: 12 }, (_, i) => (
                      <span key={i} />
                    ))}
                  </div>
                ) : slots.length === 0 ? (
                  <div className="empty">
                    <b>{note || (isToday ? "We're fully booked for the rest of today" : 'Fully booked that day')}</b>
                    <span>{barberId !== 'any' ? 'Try another day, or choose "Anyone available" for more times' : 'Try another day'}</span>
                    {barberId !== 'any' && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => pickBarber('any')}>
                        Anyone available
                      </button>
                    )}
                  </div>
                ) : (
                  groups(slots).map(([label, list]) => (
                    <div key={label} className="time-group">
                      <h2>{label}</h2>
                      <div className="times" role="radiogroup" aria-label={`${label} times`}>
                        {list.map((s) => (
                          <button
                            key={s.time}
                            type="button"
                            role="radio"
                            aria-checked={s.time === time}
                            className={`time ${s.time === time ? 'on' : ''}`}
                            onClick={() => {
                              setTime(s.time)
                              go(4)
                            }}
                          >
                            {s.time}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}

            {step === 4 && service && (
              <form onSubmit={submit} noValidate>
                <h1 ref={headingRef} tabIndex={-1}>
                  Your details
                </h1>
                <p className="lede">We only use these to hold your chair and find your booking.</p>
                <label className="field">
                  <span>Name</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    placeholder="Thabo Mokoena"
                    aria-invalid={touched && !nameOk}
                    aria-describedby="name-err"
                  />
                  {touched && !nameOk && (
                    <small id="name-err" className="err">
                      Enter your name
                    </small>
                  )}
                </label>
                <label className="field">
                  <span>Phone</span>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    onBlur={() => phoneOk && setPhone(localPhone(phoneOk))}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="082 123 4567"
                    aria-invalid={touched && !phoneOk}
                    aria-describedby="phone-err phone-hint"
                  />
                  {touched && !phoneOk ? (
                    <small id="phone-err" className="err">
                      Enter a South African number, like 082 123 4567
                    </small>
                  ) : (
                    <small id="phone-hint">You'll need it with your booking code to change or cancel</small>
                  )}
                </label>
                <button className="btn btn-lg btn-block" disabled={sending}>
                  {sending ? 'Booking…' : `Book for ${time} · ${rand(service.price)}`}
                </button>
                <p className="fine">Pay at the shop. Cancel online any time before your slot.</p>
              </form>
            )}
          </section>

          <aside className="summary" aria-label="Your booking so far">
            <h2>Your booking</h2>
            <dl>
              <div>
                <dt>Cut</dt>
                <dd>{service ? service.name : <span className="tbd">Not picked yet</span>}</dd>
              </div>
              <div>
                <dt>Barber</dt>
                <dd>{step > 1 || barberId !== 'any' ? (barber?.name ?? 'Anyone available') : <span className="tbd">Not picked yet</span>}</dd>
              </div>
              <div>
                <dt>When</dt>
                <dd>{time ? `${prettyDate(date)}, ${time}` : <span className="tbd">Not picked yet</span>}</dd>
              </div>
            </dl>
            {service && (
              <p className="summary-total">
                <span>{service.minutes} min</span>
                <b>{rand(service.price)}</b>
              </p>
            )}
          </aside>
        </div>
      </main>
    </>
  )
}

function Confirmation({ b, phone, headingRef }: { b: PublicBooking; phone: string; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const manage = `/booking/${b.code}`
  return (
    <>
      <Header minimal />
      <Backdrop src="/img/book.webp" />
      <main className="wrap confirm">
        <div className="confirm-card">
          <svg className="confirm-tick" viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="22" />
            <path d="M14 25l7 7 13-15" />
          </svg>
          <h1 ref={headingRef} tabIndex={-1}>
            You're booked, {b.name.split(' ')[0]}
          </h1>
          <p className="confirm-when">
            {prettyDate(b.date)} at {b.time}
          </p>
          <dl className="confirm-list">
            <div>
              <dt>Cut</dt>
              <dd>
                {b.service} · {rand(b.price)}
              </dd>
            </div>
            <div>
              <dt>Barber</dt>
              <dd>{b.barber}</dd>
            </div>
            <div>
              <dt>Booking code</dt>
              <dd className="code">{b.code}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{localPhone(phone)}</dd>
            </div>
          </dl>
          <div className="confirm-actions">
            <button type="button" className="btn" onClick={() => downloadICS(b)}>
              Add to calendar
            </button>
            <Link href={manage} className="btn btn-ghost">
              Manage booking
            </Link>
          </div>
          <p className="fine">Keep your code. With your phone number, it's all you need to manage this booking.</p>
        </div>
        <Link href="/" className="text-link">
          Back to the shop
        </Link>
      </main>
    </>
  )
}
