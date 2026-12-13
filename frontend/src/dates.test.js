import { describe, expect, it } from 'vitest'
import { dayBounds, localDateString, localDateTime } from './dates'

describe('horarios locales', () => {
  it('envía fechas UTC equivalentes a la selección local', () => {
    const date = localDateString(new Date(2027, 1, 10))
    const bounds = dayBounds(date)
    const start = new Date(localDateTime(date, '09:00'))
    expect(date).toBe('2027-02-10')
    expect(start.getHours()).toBe(9)
    expect(new Date(bounds.from).getHours()).toBe(0)
    expect(new Date(bounds.to).getHours()).toBe(0)
    expect(new Date(bounds.to) > new Date(bounds.from)).toBe(true)
  })
})
