import type { Booking, BookingRequest, Status } from '../../shared/booking.ts'

/** A booking as clients see it: the phone number is reduced to its last three digits. */
export type PublicBooking = Omit<Booking, 'phone'> & { phoneEnd: string }

export interface SlotView {
  time: string
  barbers: string[]
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { ...init, headers: { 'content-type': 'application/json', ...init.headers } })
  } catch {
    throw new ApiError(0, "Can't reach the booking system. Check your connection and try again")
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const message = res.status === 429 ? 'Too many tries. Wait a minute and try again' : (body?.error ?? 'Something went wrong. Try again')
    throw new ApiError(res.status, message)
  }
  return body as T
}

export const getSlots = (date: string, service: string, barber: string, signal?: AbortSignal) =>
  call<{ date: string; slots: SlotView[]; note?: string }>(`/api/availability?${new URLSearchParams({ date, service, barber })}`, { signal })

export const book = (req: BookingRequest) => call<PublicBooking>('/api/bookings', { method: 'POST', body: JSON.stringify(req) })

export const lookUp = (code: string, phone: string) => call<PublicBooking>(`/api/bookings/${encodeURIComponent(code)}?${new URLSearchParams({ phone })}`)

export const cancel = (code: string, phone: string) =>
  call<PublicBooking>(`/api/bookings/${encodeURIComponent(code)}`, { method: 'DELETE', body: JSON.stringify({ phone }) })

export const adminDay = (pin: string, date: string) =>
  call<{ date: string; bookings: Booking[] }>(`/api/admin/bookings?${new URLSearchParams({ date })}`, { headers: { 'x-admin-pin': pin } })

export const adminSet = (pin: string, code: string, status: Status) =>
  call<Booking>(`/api/admin/bookings/${code}`, { method: 'PATCH', headers: { 'x-admin-pin': pin }, body: JSON.stringify({ status }) })

/** Bookings made on this device, so clients can find them again without the code. */
const KEY = 'fd-bookings'
export interface Saved {
  code: string
  phone: string
  date: string
  time: string
  service: string
}
export function savedBookings(): Saved[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}
export function saveBooking(s: Saved) {
  const rest = savedBookings().filter((b) => b.code !== s.code)
  localStorage.setItem(KEY, JSON.stringify([s, ...rest].slice(0, 10)))
}
