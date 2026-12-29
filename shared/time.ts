/**
 * Date and time helpers. The shop runs on South African time (UTC+2, no
 * daylight saving), whatever time zone the visitor or the server is in.
 * Dates are 'YYYY-MM-DD' strings; times are minutes from midnight.
 */

const SAST = 2 * 60 * 60 * 1000

/** Today's date and the current minute in Johannesburg. */
export function nowSA(now = new Date()) {
  const d = new Date(now.getTime() + SAST)
  return { date: d.toISOString().slice(0, 10), minute: d.getUTCHours() * 60 + d.getUTCMinutes() }
}

export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().startsWith(s)

export function addDays(date: string, n: number) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 0 = Sunday. */
export const weekday = (date: string) => new Date(date + 'T00:00:00Z').getUTCDay()

export const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

export function toMin(s: string) {
  const m = /^(\d{2}):(\d{2})$/.exec(s)
  if (!m) return NaN
  const h = Number(m[1]), mm = Number(m[2])
  return h < 24 && mm < 60 ? h * 60 + mm : NaN
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const dayShort = (date: string) => DAYS[weekday(date)]
export const dayLong = (date: string) => LONG_DAYS[weekday(date)]
export const dayNum = (date: string) => Number(date.slice(8, 10))
export const monthShort = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1]
/** "Tuesday 30 Dec" */
export const prettyDate = (date: string) => `${dayLong(date)} ${dayNum(date)} ${monthShort(date)}`
