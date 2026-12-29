import { SHOP } from '../../shared/shop.ts'
import { toMin } from '../../shared/time.ts'
import type { PublicBooking } from './api.ts'

/** Johannesburg wall time → UTC in iCalendar format (20270105T080000Z). */
function utc(date: string, minute: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCMinutes(minute - 120)
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** Downloads a calendar file for the booking, which every calendar app can open. */
export function downloadICS(b: PublicBooking) {
  const start = toMin(b.time)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Lineup Lab//Booking//EN',
    'BEGIN:VEVENT',
    `UID:${b.code}@lineup-lab`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    `DTSTART:${utc(b.date, start)}`,
    `DTEND:${utc(b.date, start + b.minutes)}`,
    `SUMMARY:${b.service} with ${b.barber} at ${SHOP.name}`,
    `LOCATION:${SHOP.street}\\, ${SHOP.area}`,
    `DESCRIPTION:Booking code ${b.code}. R${b.price}\\, pay at the shop.`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Haircut in an hour',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `lineup-lab-${b.code}.ics` })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
