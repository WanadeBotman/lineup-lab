/** Everything about the shop that the site and the booking API share. */

export interface Service {
  id: string
  name: string
  price: number
  minutes: number
  blurb: string
}

export interface Barber {
  id: string
  name: string
  role: string
  bio: string
  /** Days worked, 0 = Sunday. */
  days: number[]
}

export const SHOP = {
  name: 'The Lineup Lab',
  tagline: 'Sharp cuts in the heart of Brakpan',
  street: '73 Voortrekker Road',
  area: 'Brakpan, Ekurhuleni',
}

export const SERVICES: Service[] = [
  { id: 'fade', name: 'Skin fade', price: 150, minutes: 45, blurb: 'Down to the skin, blended up to any length on top' },
  { id: 'taper', name: 'Taper', price: 130, minutes: 45, blurb: 'Clean taper at the neck and temples, natural shape kept' },
  { id: 'fade-beard', name: 'Fade + beard', price: 200, minutes: 60, blurb: 'Skin fade plus a full beard trim, shape and hot towel' },
  { id: 'scissor', name: 'Scissor cut', price: 160, minutes: 60, blurb: 'Longer styles cut by hand, washed and finished' },
  { id: 'chiskop', name: 'Chiskop', price: 80, minutes: 30, blurb: 'Full clean shave, finished with a hot towel' },
  { id: 'beard', name: 'Beard trim', price: 70, minutes: 30, blurb: 'Trimmed, lined and shaped, with beard oil to finish' },
  { id: 'lineup', name: 'Line-up', price: 60, minutes: 15, blurb: 'Fresh edges between cuts: hairline, temples and neck' },
  { id: 'kids', name: "Kids' cut", price: 90, minutes: 30, blurb: 'Any style for under-12s, patient hands guaranteed' },
]

export const BARBERS: Barber[] = [
  { id: 'sipho', name: 'Sipho', role: 'Head barber', bio: 'Twelve years behind the chair. Known for the cleanest skin fades in Brakpan', days: [2, 3, 4, 5, 6] },
  { id: 'ruan', name: 'Ruan', role: 'Scissor specialist', bio: 'Tapers, longer styles and sharp parts, all by hand. Bring a photo and he will match it', days: [1, 2, 3, 4, 5] },
  { id: 'marco', name: 'Marco', role: 'Beards and shaves', bio: 'Hot towel shaves, beard shaping and line-ups. Calm, quick and very precise', days: [1, 3, 4, 5, 6] },
]

/** Opening hours in minutes from midnight, by day (0 = Sunday). null means closed. */
export const HOURS: Record<number, [number, number] | null> = {
  0: null,
  1: [9 * 60, 18 * 60],
  2: [9 * 60, 18 * 60],
  3: [9 * 60, 18 * 60],
  4: [9 * 60, 18 * 60],
  5: [9 * 60, 18 * 60],
  6: [8 * 60, 16 * 60],
}

/** Slots start every STEP minutes; bookings are held in STEP-minute blocks. */
export const STEP = 15
/** How many days ahead clients can book, today included. */
export const BOOK_AHEAD_DAYS = 14
/** The earliest slot today is at least this many minutes from now. */
export const MIN_NOTICE = 30

export const serviceById = (id: string) => SERVICES.find((s) => s.id === id)
export const barberById = (id: string) => BARBERS.find((b) => b.id === id)
export const rand = (n: number) => `R${n}`
