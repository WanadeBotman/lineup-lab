import type { Config } from '@netlify/functions'
import { barberById, serviceById } from '../../shared/shop.ts'
import { barbersOn, dateProblem, freeSlots } from '../../shared/slots.ts'
import { hhmm } from '../../shared/time.ts'
import { fail, json } from '../lib/http.ts'
import { takenOn } from '../lib/store.ts'

/** GET /api/availability?date=YYYY-MM-DD&service=fade&barber=sipho|any */
export default async (req: Request) => {
  const q = new URL(req.url).searchParams
  const date = q.get('date') ?? ''
  const service = serviceById(q.get('service') ?? '')
  const barber = q.get('barber') ?? 'any'

  if (!service) return fail(400, 'Unknown service')
  if (barber !== 'any' && !barberById(barber)) return fail(400, 'Unknown barber')
  const problem = dateProblem(date)
  if (problem) return json({ date, slots: [], note: problem })

  const working = barbersOn(date, barber)
  if (!working.length) return json({ date, slots: [], note: `${barberById(barber)?.name} isn't in that day` })

  const slots = freeSlots(date, service, working, await takenOn(date))
  return json({ date, slots: slots.map((s) => ({ time: hhmm(s.time), barbers: s.barbers })) })
}

export const config: Config = {
  path: '/api/availability',
  method: 'GET',
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
