import { describe, expect, it } from 'vitest'
import { blocks, bookableDates, dateProblem, freeSlots, type Taken } from './slots.ts'
import { BARBERS, serviceById } from './shop.ts'
import { addDays, hhmm, nowSA, toMin, weekday } from './time.ts'

const fade = serviceById('fade')!
const lineup = serviceById('lineup')!
const sipho = BARBERS.find((b) => b.id === 'sipho')!
const ruan = BARBERS.find((b) => b.id === 'ruan')!
// 2027-01-05 is a Tuesday (open 09:00 to 18:00); "now" is a week earlier.
const TUE = '2027-01-05'
const NOW = new Date('2026-12-29T08:00:00Z')

describe('time', () => {
  it('reads Johannesburg time from UTC', () => {
    expect(nowSA(new Date('2026-12-29T22:30:00Z'))).toEqual({ date: '2026-12-30', minute: 30 })
  })
  it('converts times both ways', () => {
    expect(hhmm(toMin('09:45'))).toBe('09:45')
    expect(toMin('24:00')).toBeNaN()
    expect(toMin('9:00')).toBeNaN()
  })
  it('knows the weekday', () => {
    expect(weekday(TUE)).toBe(2)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('blocks', () => {
  it('splits a booking into 15-minute blocks', () => {
    expect(blocks(540, 45)).toEqual([540, 555, 570])
    expect(blocks(540, 15)).toEqual([540])
  })
})

describe('dates', () => {
  it('offers two weeks from today', () => {
    const d = bookableDates(NOW)
    expect(d).toHaveLength(14)
    expect(d[0]).toBe('2026-12-29')
  })
  it('rejects closed and out-of-range days', () => {
    expect(dateProblem('2027-01-03', NOW)).toMatch(/closed/) // Sunday
    expect(dateProblem('2027-02-01', NOW)).toMatch(/two weeks/)
    expect(dateProblem('2026-12-28', NOW)).toMatch(/two weeks/)
    expect(dateProblem(TUE, NOW)).toBeNull()
  })
})

describe('freeSlots', () => {
  it('fits the whole service before closing', () => {
    const slots = freeSlots(TUE, fade, [sipho], new Map(), NOW)
    expect(hhmm(slots[0].time)).toBe('09:00')
    expect(hhmm(slots.at(-1)!.time)).toBe('17:15')
    expect(hhmm(freeSlots(TUE, lineup, [sipho], new Map(), NOW).at(-1)!.time)).toBe('17:45')
  })

  it('skips times that overlap a held block', () => {
    const taken: Taken = new Map([['sipho', new Set([600])]]) // 10:00 to 10:15
    const times = freeSlots(TUE, fade, [sipho], taken, NOW).map((s) => hhmm(s.time))
    expect(times).toContain('09:15') // ends 10:00
    expect(times).not.toContain('09:30')
    expect(times).not.toContain('10:00')
    expect(times).toContain('10:15')
  })

  it('keeps a time open while any chosen barber is free', () => {
    const taken: Taken = new Map([['sipho', new Set([600, 615, 630])]])
    const at10 = freeSlots(TUE, fade, [sipho, ruan], taken, NOW).find((s) => hhmm(s.time) === '10:00')
    expect(at10?.barbers).toEqual(['ruan'])
  })

  it('hides past times today, with 30 minutes notice', () => {
    const now = new Date(`${TUE}T09:10:00Z`) // 11:10 in Johannesburg
    expect(hhmm(freeSlots(TUE, fade, [sipho], new Map(), now)[0].time)).toBe('11:45')
  })

  it('has nothing on a closed day', () => {
    expect(freeSlots('2027-01-03', fade, [sipho], new Map(), NOW)).toEqual([])
  })
})
