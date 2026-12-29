/** The booking record and the checks on what clients send. */

export type Status = 'confirmed' | 'done' | 'no-show' | 'cancelled'

export interface Booking {
  code: string
  serviceId: string
  service: string
  price: number
  minutes: number
  barberId: string
  barber: string
  date: string
  /** 'HH:MM' */
  time: string
  name: string
  phone: string
  status: Status
  createdAt: string
}

/** What the booking form sends. */
export interface BookingRequest {
  serviceId: string
  barberId: string
  date: string
  time: string
  name: string
  phone: string
}

/** Code alphabet without look-alikes (0/O, 1/I/L). */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function newCode(random: (n: number) => number = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n) {
  return Array.from({ length: 6 }, () => ALPHABET[random(ALPHABET.length)]).join('')
}

export const isCode = (s: string) => new RegExp(`^[${ALPHABET}]{6}$`).test(s)

/**
 * A South African mobile or landline in any common format, as +27XXXXXXXXX.
 * Returns null if it isn't one.
 */
export function normalisePhone(input: string) {
  const digits = input.replace(/[\s()-]/g, '')
  let rest: string | null = null
  if (/^0\d{9}$/.test(digits)) rest = digits.slice(1)
  else if (/^\+27\d{9}$/.test(digits)) rest = digits.slice(3)
  else if (/^27\d{9}$/.test(digits)) rest = digits.slice(2)
  if (!rest || rest[0] === '0') return null
  return '+27' + rest
}

/** "+27 82 123 4567" → "082 123 4567" */
export const localPhone = (p: string) => (p.startsWith('+27') ? `0${p.slice(3, 5)} ${p.slice(5, 8)} ${p.slice(8)}` : p)

export function cleanName(input: string) {
  const name = input.trim().replace(/\s+/g, ' ')
  return name.length >= 2 && name.length <= 50 && /^[\p{L}\p{M}' .-]+$/u.test(name) ? name : null
}
