import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { localPhone, type Booking, type Status } from '../../shared/booking.ts'
import { BARBERS, rand } from '../../shared/shop.ts'
import { addDays, nowSA, prettyDate, toMin } from '../../shared/time.ts'
import { Backdrop, Mark } from '../components/Chrome.tsx'
import { ApiError, adminDay, adminSet } from '../lib/api.ts'
import { Link } from '../lib/router.tsx'

const PIN_KEY = 'fd-admin-pin'
const LABEL: Record<Status, string> = { confirmed: 'Booked', done: 'Done', 'no-show': 'No-show', cancelled: 'Cancelled' }

export function Admin() {
  const [pin, setPin] = useState(() => sessionStorage.getItem(PIN_KEY) ?? '')
  const [authed, setAuthed] = useState(false)
  const [date, setDate] = useState(() => nowSA().date)
  const [list, setList] = useState<Booking[] | null>(null)
  const [error, setError] = useState('')
  const [barber, setBarber] = useState('all')
  const [busy, setBusy] = useState('')

  const load = useCallback(
    async (p = pin, d = date) => {
      setError('')
      try {
        const r = await adminDay(p, d)
        setList(r.bookings)
        setAuthed(true)
        sessionStorage.setItem(PIN_KEY, p)
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          sessionStorage.removeItem(PIN_KEY)
          setAuthed(false)
        }
        setError(e instanceof ApiError ? e.message : 'Something went wrong')
      }
    },
    [pin, date],
  )

  useEffect(() => {
    if (pin && (authed || sessionStorage.getItem(PIN_KEY))) {
      setList(null)
      load(pin, date)
    }
  }, [date])

  const login = (e: FormEvent) => {
    e.preventDefault()
    if (pin) load(pin, date)
  }

  async function mark(b: Booking, status: Status) {
    setBusy(b.code)
    try {
      const next = await adminSet(pin, b.code, status)
      setList((l) => l?.map((x) => (x.code === b.code ? next : x)) ?? null)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong')
    } finally {
      setBusy('')
    }
  }

  if (!authed) {
    return (
      <>
      <Backdrop src="/img/b-chair.webp" />
      <main className="wrap admin-login">
        <form className="confirm-card" onSubmit={login}>
          <Mark size={48} />
          <h1>Barber login</h1>
          <p className="lede">Enter the shop PIN to see the day's bookings.</p>
          <label className="field">
            <span>PIN</span>
            <input value={pin} onChange={(e) => setPin(e.target.value)} type="password" inputMode="numeric" autoComplete="current-password" autoFocus />
          </label>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-lg btn-block">Open the book</button>
          <Link href="/" className="text-link">
            Back to the site
          </Link>
        </form>
      </main>
      </>
    )
  }

  const shown = (list ?? []).filter((b) => barber === 'all' || b.barberId === barber)
  const live = shown.filter((b) => b.status !== 'cancelled')
  const takings = live.filter((b) => b.status !== 'no-show').reduce((s, b) => s + b.price, 0)
  const now = nowSA()
  const nextUp = date === now.date ? live.find((b) => b.status === 'confirmed' && toMin(b.time) + b.minutes > now.minute) : undefined

  return (
    <main className="wrap admin">
      <header className="admin-top">
        <Link href="/" className="brand">
          <Mark />
          <span>The book</span>
        </Link>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            sessionStorage.removeItem(PIN_KEY)
            setPin('')
            setAuthed(false)
          }}
        >
          Lock
        </button>
      </header>

      <div className="admin-day">
        <button type="button" className="icon-btn" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>
          ‹
        </button>
        <h1>{date === now.date ? `Today, ${prettyDate(date)}` : prettyDate(date)}</h1>
        <button type="button" className="icon-btn" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}>
          ›
        </button>
        {date !== now.date && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDate(now.date)}>
            Today
          </button>
        )}
      </div>

      <div className="admin-stats">
        <div>
          <span>Bookings</span>
          <b>{list ? live.length : '–'}</b>
        </div>
        <div>
          <span>Takings</span>
          <b>{list ? rand(takings) : '–'}</b>
        </div>
        {date === now.date && (
          <div>
            <span>Next up</span>
            <b>{nextUp ? `${nextUp.time} ${nextUp.name.split(' ')[0]}` : 'Nobody'}</b>
          </div>
        )}
      </div>

      <div className="chips" role="radiogroup" aria-label="Barber">
        {[{ id: 'all', name: 'Everyone' }, ...BARBERS].map((b) => (
          <button key={b.id} type="button" role="radio" aria-checked={barber === b.id} className={`chip ${barber === b.id ? 'on' : ''}`} onClick={() => setBarber(b.id)}>
            {b.name}
          </button>
        ))}
      </div>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {list === null ? (
        <div className="rows-skel">
          <span />
          <span />
          <span />
        </div>
      ) : shown.length === 0 ? (
        <div className="empty">
          <b>No bookings{barber !== 'all' ? ` for ${BARBERS.find((b) => b.id === barber)?.name}` : ''}</b>
          <span>New bookings show up here when you refresh.</span>
        </div>
      ) : (
        <ul className="rows">
          {shown.map((b) => (
            <li key={b.code} className={`row is-${b.status}`}>
              <div className="row-time">
                <b>{b.time}</b>
                <span>{b.minutes} min</span>
              </div>
              <div className="row-main">
                <b>{b.name}</b>
                <span>
                  {b.service} · {b.barber} · {rand(b.price)}
                </span>
                <a href={`tel:${b.phone}`}>{localPhone(b.phone)}</a>
              </div>
              <div className="row-side">
                <span className={`pill pill-${b.status}`}>{LABEL[b.status]}</span>
                {b.status !== 'cancelled' && (
                  <div className="row-actions">
                    {b.status !== 'done' && (
                      <button type="button" className="btn btn-sm" disabled={busy === b.code} onClick={() => mark(b, 'done')}>
                        Done
                      </button>
                    )}
                    {b.status === 'confirmed' && (
                      <button type="button" className="btn btn-ghost btn-sm" disabled={busy === b.code} onClick={() => mark(b, 'no-show')}>
                        No-show
                      </button>
                    )}
                    {b.status !== 'confirmed' && (
                      <button type="button" className="btn btn-ghost btn-sm" disabled={busy === b.code} onClick={() => mark(b, 'confirmed')}>
                        Undo
                      </button>
                    )}
                    {b.status === 'confirmed' && (
                      <button type="button" className="btn btn-ghost btn-sm" disabled={busy === b.code} onClick={() => mark(b, 'cancelled')}>
                        Cancel
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="btn btn-ghost refresh" onClick={() => load()}>
        Refresh
      </button>
    </main>
  )
}
