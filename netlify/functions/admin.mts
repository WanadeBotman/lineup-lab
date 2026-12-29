import { createHash, timingSafeEqual } from 'node:crypto'
import type { Config } from '@netlify/functions'
import { isCode, type Status } from '../../shared/booking.ts'
import { isDate } from '../../shared/time.ts'
import { fail, json, readJSON, str, tail } from '../lib/http.ts'
import { bookingsOn, getBooking, setStatus } from '../lib/store.ts'

const STATUSES: Status[] = ['confirmed', 'done', 'no-show', 'cancelled']
const digest = (s: string) => createHash('sha256').update(s).digest()

/** Checks the x-admin-pin header against the ADMIN_PIN environment variable. */
function authorised(req: Request) {
  const pin = process.env.ADMIN_PIN
  if (!pin) return 'unset'
  return timingSafeEqual(digest(req.headers.get('x-admin-pin') ?? ''), digest(pin)) ? 'ok' : 'wrong'
}

/**
 * GET   /api/admin/bookings?date=YYYY-MM-DD   the day's bookings
 * PATCH /api/admin/bookings/:code            { status } to mark done, no-show or cancelled
 */
export default async (req: Request) => {
  const auth = authorised(req)
  if (auth === 'unset') return fail(503, 'The admin PIN has not been set up')
  if (auth === 'wrong') return fail(401, "That PIN isn't right")

  if (req.method === 'GET') {
    const date = new URL(req.url).searchParams.get('date') ?? ''
    if (!isDate(date)) return fail(400, 'Pick a date')
    return json({ date, bookings: await bookingsOn(date) })
  }

  if (req.method === 'PATCH') {
    const code = tail(req, '/api/admin/bookings').toUpperCase()
    const body = await readJSON(req)
    const status = str(body?.status) as Status
    if (!isCode(code)) return fail(400, 'No booking with that code')
    if (!STATUSES.includes(status)) return fail(400, 'Unknown status')
    const b = await getBooking(code)
    if (!b) return fail(400, 'No booking with that code')
    if (b.status === 'cancelled' && status !== 'cancelled') return fail(400, 'A cancelled booking has given up its slot and can’t be restored')
    return json(await setStatus(b, status))
  }

  return fail(405, 'Method not allowed')
}

export const config: Config = {
  path: ['/api/admin/bookings', '/api/admin/bookings/:code'],
  method: ['GET', 'PATCH'],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
