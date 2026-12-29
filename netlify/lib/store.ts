/**
 * Booking storage on Netlify Blobs.
 *
 * Keys:
 *   lock/<date>/<barber>/<HHMM>  one per 15-minute block a booking holds; the value is the booking code
 *   booking/<code>               the full booking
 *   day/<date>/<code>            index, so the barber's page can list a day
 *
 * Double booking is prevented by writing each lock with `onlyIfNew`: if two
 * clients race for the same block, only one write succeeds, and the loser
 * releases whatever it had already taken.
 */
import { getStore, type Store } from '@netlify/blobs'
import { newCode, type Booking, type Status } from '../../shared/booking.ts'
import { barbersOn, blocks, type Taken } from '../../shared/slots.ts'
import type { Barber, Service } from '../../shared/shop.ts'
import { hhmm } from '../../shared/time.ts'

let cached: Store | undefined
export const store = () => (cached ??= getStore({ name: 'fade-district', consistency: 'strong' }))

const lockKey = (date: string, barber: string, min: number) => `lock/${date}/${barber}/${hhmm(min).replace(':', '')}`

/** Which blocks are held on a date, per barber. */
export async function takenOn(date: string): Promise<Taken> {
  const { blobs } = await store().list({ prefix: `lock/${date}/` })
  const taken: Taken = new Map()
  for (const { key } of blobs) {
    const [, , barber, t] = key.split('/')
    const min = Number(t.slice(0, 2)) * 60 + Number(t.slice(2))
    if (!taken.has(barber)) taken.set(barber, new Set())
    taken.get(barber)!.add(min)
  }
  return taken
}

/** Tries to hold every block for one barber. All or nothing. */
async function hold(date: string, barber: string, start: number, minutes: number, code: string) {
  const got: string[] = []
  for (const m of blocks(start, minutes)) {
    const key = lockKey(date, barber, m)
    const { modified } = await store().set(key, code, { onlyIfNew: true })
    if (!modified) {
      await Promise.all(got.map((k) => store().delete(k)))
      return false
    }
    got.push(key)
  }
  return true
}

async function release(b: Booking) {
  const start = Number(b.time.slice(0, 2)) * 60 + Number(b.time.slice(3))
  const keys = blocks(start, b.minutes).map((m) => lockKey(b.date, b.barberId, m))
  // Only remove locks this booking owns.
  await Promise.all(
    keys.map(async (k) => {
      if ((await store().get(k, { type: 'text' })) === b.code) await store().delete(k)
    }),
  )
}

export interface NewBooking {
  service: Service
  barberId: string
  date: string
  start: number
  name: string
  phone: string
}

/** Books the slot, or returns null if no chosen barber is free for it any more. */
export async function createBooking(input: NewBooking): Promise<Booking | null> {
  const { service, date, start } = input
  let candidates: Barber[] = barbersOn(date, input.barberId)
  if (input.barberId === 'any') {
    // Spread work evenly: try the barber with the fewest booked blocks first.
    const taken = await takenOn(date)
    candidates = [...candidates].sort((a, b) => (taken.get(a.id)?.size ?? 0) - (taken.get(b.id)?.size ?? 0))
  }

  let code = newCode()
  while (await store().get(`booking/${code}`, { type: 'text' })) code = newCode()

  for (const barber of candidates) {
    if (!(await hold(date, barber.id, start, service.minutes, code))) continue
    const booking: Booking = {
      code,
      serviceId: service.id,
      service: service.name,
      price: service.price,
      minutes: service.minutes,
      barberId: barber.id,
      barber: barber.name,
      date,
      time: hhmm(start),
      name: input.name,
      phone: input.phone,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    }
    await store().setJSON(`booking/${code}`, booking)
    await store().set(`day/${date}/${code}`, '')
    return booking
  }
  return null
}

export const getBooking = async (code: string) => (await store().get(`booking/${code}`, { type: 'json' })) as Booking | null

export async function setStatus(b: Booking, status: Status) {
  if (status === 'cancelled' && b.status !== 'cancelled') await release(b)
  const next = { ...b, status }
  await store().setJSON(`booking/${b.code}`, next)
  return next
}

export async function bookingsOn(date: string) {
  const { blobs } = await store().list({ prefix: `day/${date}/` })
  const all = await Promise.all(blobs.map(({ key }) => getBooking(key.split('/')[2])))
  return all.filter((b): b is Booking => b != null).sort((a, b) => a.time.localeCompare(b.time))
}
