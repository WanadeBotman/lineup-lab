import { describe, expect, it } from 'vitest'
import { cleanName, isCode, localPhone, newCode, normalisePhone } from './booking.ts'

describe('normalisePhone', () => {
  it('accepts the usual South African formats', () => {
    expect(normalisePhone('082 123 4567')).toBe('+27821234567')
    expect(normalisePhone('+27 82 123 4567')).toBe('+27821234567')
    expect(normalisePhone('27821234567')).toBe('+27821234567')
    expect(normalisePhone('(011) 123-4567')).toBe('+27111234567')
  })
  it('rejects anything else', () => {
    expect(normalisePhone('12345')).toBeNull()
    expect(normalisePhone('0021234567')).toBeNull()
    expect(normalisePhone('+44 20 7946 0958')).toBeNull()
  })
  it('formats for display', () => {
    expect(localPhone('+27821234567')).toBe('082 123 4567')
  })
})

describe('cleanName', () => {
  it('tidies spaces and allows accents and hyphens', () => {
    expect(cleanName('  Thabo   Mokoena ')).toBe('Thabo Mokoena')
    expect(cleanName("Zoë O'Neill-Dlamini")).toBe("Zoë O'Neill-Dlamini")
  })
  it('rejects junk', () => {
    expect(cleanName('a')).toBeNull()
    expect(cleanName('<script>')).toBeNull()
    expect(cleanName('x'.repeat(51))).toBeNull()
  })
})

describe('codes', () => {
  it('makes six-character codes without look-alike letters', () => {
    for (let i = 0; i < 200; i++) {
      const c = newCode()
      expect(isCode(c)).toBe(true)
      expect(c).not.toMatch(/[01OIL]/)
    }
  })
})
