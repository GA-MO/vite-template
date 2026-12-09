import { describe, expect, it } from 'vitest'
import { formatBuddhistDate } from './buddhistDate'

describe('formatBuddhistDate', () => {
  it('prints the Buddhist Era year, 543 years after the Gregorian one', () => {
    expect(formatBuddhistDate(new Date(2026, 11, 10))).toBe('10 ธ.ค. 2569')
  })

  it('handles the first day of the year', () => {
    expect(formatBuddhistDate(new Date(2027, 0, 1))).toBe('1 ม.ค. 2570')
  })

  it('throws on an invalid date instead of printing "Invalid Date"', () => {
    expect(() => formatBuddhistDate(new Date(Number.NaN))).toThrow(RangeError)
  })
})
