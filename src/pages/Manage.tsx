import { useEffect, useRef, useState, type FormEvent } from 'react'
import { isCode, localPhone, normalisePhone } from '../../shared/booking.ts'
import { rand } from '../../shared/shop.ts'
import { nowSA, prettyDate, toMin } from '../../shared/time.ts'
import { Backdrop, Footer, Header } from '../components/Chrome.tsx'
import { ApiError, cancel, lookUp, savedBookings, type PublicBooking } from '../lib/api.ts'
import { downloadICS } from '../lib/ics.ts'
import { Link, navigate } from '../lib/router.tsx'

const STATUS_TEXT: Record<PublicBooking['status'], string> = {
  confirmed: 'Confirmed',
  done: 'Done',
  'no-show': 'Missed',
  cancelled: 'Cancelled',
}

const upcoming = (b: { date: string; time: string }) => {
  const now = nowSA()
  return b.date > now.date || (b.date === now.date && toMin(b.time) > now.minute)
}

export function Manage({ code: initial }: { code: string }) {
  const saved = savedBookings()
  const mine = saved.find((s) => s.code === initial.toUpperCase())
  const [code, setCode] = useState(initial.toUpperCase())
  const [phone, setPhone] = useState(mine ? localPhone(mine.phone) : '')
  const [booking, setBooking] = useState<PublicBooking | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)

  async function find(c = code, p = phone) {
    const cleanCode = c.trim().toUpperCase()
    const cleanPhone = normalisePhone(p)
    if (!isCode(cleanCode)) return setError('Booking codes are six letters and numbers, like K7MQ2X')
    if (!cleanPhone) return setError('Enter the phone number you booked with')
    setBusy(true)
    setError('')
    try {
      const b = await lookUp(cleanCode, cleanPhone)
      setBooking(b)
      if (location.pathname !== `/booking/${b.code}`) navigate(`/booking/${b.code}`, { replace: true })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again')
    } finally {
      setBusy(false)
    }
  }

  // A booking made on this device opens straight away.
  useEffect(() => {
    if (mine) find(mine.code, mine.phone)
  }, [])

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [booking])

  async function doCancel() {
    if (!booking) return
    setBusy(true)
    setError('')
    try {
      setBooking(await cancel(booking.code, normalisePhone(phone) ?? ''))
      setConfirming(false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again')
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    find()
  }

  const others = saved.filter((s) => s.code !== booking?.code && upcoming(s))

  return (
    <>
      <Header minimal />
      <Backdrop src="/img/book.webp" />
      <main className="wrap manage">
        {booking ? (
          <div className="confirm-card">
            <p className={`pill pill-${booking.status}`}>{STATUS_TEXT[booking.status]}</p>
            <h1 ref={headingRef} tabIndex={-1}>
              {prettyDate(booking.date)} at {booking.time}
            </h1>
            <dl className="confirm-list">
              <div>
                <dt>Cut</dt>
                <dd>
                  {booking.service} · {rand(booking.price)}
                </dd>
              </div>
              <div>
                <dt>Barber</dt>
                <dd>{booking.barber}</dd>
              </div>
              <div>
                <dt>Name</dt>
                <dd>{booking.name}</dd>
              </div>
              <div>
                <dt>Booking code</dt>
                <dd className="code">{booking.code}</dd>
              </div>
            </dl>
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
            {booking.status === 'confirmed' && upcoming(booking) && (
              <>
                {confirming ? (
                  <div className="confirm-cancel" role="group" aria-label="Confirm cancellation">
                    <p>Cancel this booking? Your slot goes back on the board.</p>
                    <div className="confirm-actions">
                      <button type="button" className="btn btn-danger" onClick={doCancel} disabled={busy}>
                        {busy ? 'Cancelling…' : 'Yes, cancel it'}
                      </button>
                      <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
                        Keep it
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="confirm-actions">
                    <button type="button" className="btn" onClick={() => downloadICS(booking)}>
                      Add to calendar
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => setConfirming(true)}>
                      Cancel booking
                    </button>
                  </div>
                )}
                <p className="fine">Need a different time? Cancel this one and book again.</p>
              </>
            )}
            {booking.status === 'cancelled' && (
              <div className="confirm-actions">
                <Link href={`/book?service=${booking.serviceId}`} className="btn">
                  Book again
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form className="confirm-card lookup" onSubmit={submit} noValidate>
            <h1 ref={headingRef} tabIndex={-1}>
              Find your booking
            </h1>
            <p className="lede">Enter the code from your confirmation and the number you booked with.</p>
            <label className="field">
              <span>Booking code</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="K7MQ2X"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                maxLength={6}
                className="code-input"
              />
            </label>
            <label className="field">
              <span>Phone</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder="082 123 4567" />
            </label>
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-lg btn-block" disabled={busy}>
              {busy ? 'Looking…' : 'Find booking'}
            </button>
          </form>
        )}

        {others.length > 0 && (
          <section className="saved" aria-labelledby="saved-h">
            <h2 id="saved-h">Booked on this device</h2>
            <ul>
              {others.map((s) => (
                <li key={s.code}>
                  <button
                    type="button"
                    onClick={() => {
                      setCode(s.code)
                      setPhone(localPhone(s.phone))
                      find(s.code, s.phone)
                    }}
                  >
                    <b>{s.service}</b>
                    <span>
                      {prettyDate(s.date)}, {s.time}
                    </span>
                    <span className="code">{s.code}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </>
  )
}
