import { BARBERS, BOOK_AHEAD_DAYS, HOURS, MIN_NOTICE, STEP, type Barber, type Service } from './shop.ts'
import { addDays, nowSA, weekday } from './time.ts'

/** Blocks already held, per barber: barber id → set of block start minutes. */
export type Taken = Map<string, Set<number>>

export interface Slot {
  /** Start, in minutes from midnight. */
  time: number
  /** Barbers free for the whole service at this time. */
  barbers: string[]
}

/** The STEP-minute blocks a booking starting at `start` occupies. */
export function blocks(start: number, minutes: number) {
  const out: number[] = []
  for (let t = start; t < start + minutes; t += STEP) out.push(t)
  return out
}

/** The dates clients can book, today first. */
export function bookableDates(now = new Date()) {
  const today = nowSA(now).date
  return Array.from({ length: BOOK_AHEAD_DAYS }, (_, i) => addDays(today, i))
}

export const isOpen = (date: string) => HOURS[weekday(date)] != null

export const barbersOn = (date: string, only?: string) =>
  BARBERS.filter((b) => b.days.includes(weekday(date)) && (!only || only === 'any' || b.id === only))

/** Why a date can't be booked, or null if it can. */
export function dateProblem(date: string, now = new Date()) {
  if (!bookableDates(now).includes(date)) return 'Pick a date in the next two weeks'
  if (!isOpen(date)) return "We're closed that day"
  return null
}

/**
 * Every start time on `date` where the service fits before closing and at least
 * one of the chosen barbers is free for all of it. Past times today, and times
 * inside the notice period, are left out.
 */
export function freeSlots(date: string, service: Service, barbers: Barber[], taken: Taken, now = new Date()): Slot[] {
  const hours = HOURS[weekday(date)]
  if (!hours) return []
  const [open, close] = hours
  const sa = nowSA(now)
  const earliest = date === sa.date ? sa.minute + MIN_NOTICE : -1
  const out: Slot[] = []
  for (let t = open; t + service.minutes <= close; t += STEP) {
    if (t < earliest) continue
    const need = blocks(t, service.minutes)
    const free = barbers.filter((b) => {
      const held = taken.get(b.id)
      return !held || need.every((m) => !held.has(m))
    })
    if (free.length) out.push({ time: t, barbers: free.map((b) => b.id) })
  }
  return out
}
