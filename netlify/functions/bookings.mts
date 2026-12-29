import type { Config } from '@netlify/functions'
import { cleanName, isCode, normalisePhone, type Booking } from '../../shared/booking.ts'
import { barberById, serviceById } from '../../shared/shop.ts'
import { barbersOn, dateProblem, freeSlots } from '../../shared/slots.ts'
import { nowSA, toMin } from '../../shared/time.ts'
import { fail, json, readJSON, str, tail } from '../lib/http.ts'
import { createBooking, getBooking, setStatus, takenOn } from '../lib/store.ts'

/** What a client may see of their own booking. */
const publicView = ({ phone, ...b }: Booking) => ({ ...b, phoneEnd: phone.slice(-3) })

const hasStarted = (b: Booking) => {
  const now = nowSA()
  return b.date < now.date || (b.date === now.date && toMin(b.time) <= now.minute)
}

/**
 * Finds a booking for a client, who proves it's theirs with the phone number.
 * A wrong code and a wrong number get the same answer, so neither can be probed
 * on its own. (Not 404: Netlify treats a function's 404 as "try a static file".)
 */
type Owned = { booking: Booking; error?: undefined } | { booking?: undefined; error: Response }

async function own(req: Request, phoneInput: string): Promise<Owned> {
  const notFound: Owned = { error: fail(400, "We couldn't find a booking with that code and number") }
  const code = tail(req, '/api/bookings').toUpperCase()
  const phone = normalisePhone(phoneInput)
  if (!isCode(code) || !phone) return notFound
  const b = await getBooking(code)
  if (!b || b.phone !== phone) return notFound
  return { booking: b }
}

async function create(req: Request) {
  const body = await readJSON(req)
  if (!body) return fail(400, 'Send the booking as JSON')

  const service = serviceById(str(body.serviceId))
  const barberId = str(body.barberId) || 'any'
  const date = str(body.date)
  const start = toMin(str(body.time))
  const name = cleanName(str(body.name))
  const phone = normalisePhone(str(body.phone))

  if (!service) return fail(400, 'Pick a service')
  if (barberId !== 'any' && !barberById(barberId)) return fail(400, 'Pick a barber')
  const problem = dateProblem(date)
  if (problem) return fail(400, problem)
  if (Number.isNaN(start)) return fail(400, 'Pick a time')
  if (!name) return fail(400, 'Enter your name, 2 to 50 letters')
  if (!phone) return fail(400, 'Enter a South African phone number, like 082 123 4567')

  // The time must be a real slot: inside opening hours, on the grid, not in the past.
  const working = barbersOn(date, barberId)
  const slot = freeSlots(date, service, working, new Map()).find((s) => s.time === start)
  if (!slot) return fail(400, "That time isn't available")
  const free = freeSlots(date, service, working, await takenOn(date)).some((s) => s.time === start)
  if (!free) return fail(409, 'Someone just booked that time. Pick another one')

  const booking = await createBooking({ service, barberId, date, start, name, phone })
  if (!booking) return fail(409, 'Someone just booked that time. Pick another one')
  return json(publicView(booking), 201)
}

/**
 * POST   /api/bookings          make a booking
 * GET    /api/bookings/:code?phone=...   look one up
 * DELETE /api/bookings/:code    cancel, with { phone } in the body
 */
export default async (req: Request) => {
  const path = new URL(req.url).pathname.replace(/\/$/, '')
  if (path === '/api/bookings') {
    return req.method === 'POST' ? create(req) : fail(405, 'Use POST to make a booking')
  }

  if (req.method === 'GET') {
    const { booking, error } = await own(req, new URL(req.url).searchParams.get('phone') ?? '')
    return error ?? json(publicView(booking))
  }

  if (req.method === 'DELETE') {
    const body = await readJSON(req)
    const { booking, error } = await own(req, str(body?.phone))
    if (error) return error
    if (booking.status === 'cancelled') return json(publicView(booking))
    if (booking.status !== 'confirmed' || hasStarted(booking)) return fail(400, 'This booking has already started, so it can no longer be cancelled online')
    return json(publicView(await setStatus(booking, 'cancelled')))
  }

  return fail(405, 'Method not allowed')
}

export const config: Config = {
  path: ['/api/bookings', '/api/bookings/:code'],
  method: ['GET', 'POST', 'DELETE'],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
