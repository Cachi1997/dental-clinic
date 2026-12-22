import { afterEach, describe, expect, it, vi } from 'vitest'
import { dayEnd, dayStart, today } from './clinic-time'

describe('today', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    ['2026-12-23T02:59:00Z', '2026-12-22'],
    ['2026-12-23T03:00:00Z', '2026-12-23'],
  ])('at %s is %s in Argentina', (now, expected) => {
    vi.useFakeTimers({ now: new Date(now) })

    expect(today()).toBe(expected)
  })
})

describe('dayStart and dayEnd', () => {
  it('go from midnight to midnight in Argentina', () => {
    expect(dayStart('2026-12-31').toISOString()).toBe(
      '2026-12-31T03:00:00.000Z',
    )
    expect(dayEnd('2026-12-31').toISOString()).toBe('2027-01-01T03:00:00.000Z')
  })
})
