import { describe, expect, it } from 'vitest'
import request from 'supertest'
import { z } from 'zod'
import {
  openingHoursSchema,
  weekdays,
  type OpeningRange,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'

const URL = '/api/opening-hours'

const morning: OpeningRange = { start: '09:00', end: '13:00' }
const afternoon: OpeningRange = { start: '17:00', end: '21:00' }

// A week that only opens on Monday, at the given times.
const mondayWith = (...ranges: OpeningRange[]) => ({
  days: weekdays.map((weekday) => ({
    weekday,
    ranges: weekday === 1 ? ranges : [],
  })),
})

const get = () => request(app).get(URL)
const put = (body: object) => request(app).put(URL).send(body)

const asHours = (body: unknown) => openingHoursSchema.parse(body)
const asErrors = (body: unknown) =>
  z.object({ errors: z.record(z.string(), z.string()) }).parse(body).errors

describe('GET /api/opening-hours', () => {
  it('returns the seven days, closed when they have no ranges', async () => {
    const response = await get()

    expect(response.status).toBe(200)
    expect(asHours(response.body)).toEqual(mondayWith())
  })
})

describe('PUT /api/opening-hours', () => {
  it('saves a day with a break, ordered by time', async () => {
    const response = await put(mondayWith(afternoon, morning))
    const stored = await get()

    expect(response.status).toBe(200)
    expect(asHours(response.body)).toEqual(mondayWith(morning, afternoon))
    expect(asHours(stored.body)).toEqual(mondayWith(morning, afternoon))
  })

  it('replaces the hours there were', async () => {
    await put(mondayWith(morning, afternoon))

    await put(mondayWith({ start: '08:30', end: '12:15' }))
    const stored = await get()

    expect(asHours(stored.body)).toEqual(
      mondayWith({ start: '08:30', end: '12:15' }),
    )
  })

  it('never mixes two weeks saved at the same time', async () => {
    const weeks = [mondayWith(morning), mondayWith(afternoon)]

    const responses = await Promise.all(weeks.map(put))
    const stored = await get()

    expect(responses.map(({ status }) => status)).toEqual([200, 200])
    expect(weeks).toContainEqual(asHours(stored.body))
  })

  it.each([
    ['without a start', { start: '', end: '13:00' }, 'start'],
    ['without an end', { start: '09:00', end: '' }, 'end'],
    ['outside the 15 minute steps', { start: '09:10', end: '13:00' }, 'start'],
    ['that ends before it starts', { start: '13:00', end: '09:00' }, 'end'],
    ['that ends when it starts', { start: '09:00', end: '09:00' }, 'end'],
  ])('rejects a range %s', async (_, range, field) => {
    const response = await put(mondayWith(range))

    expect(response.status).toBe(400)
    expect(Object.keys(asErrors(response.body))).toEqual([
      `days.0.ranges.0.${field}`,
    ])
  })

  it('rejects ranges of the same day that overlap', async () => {
    await put(mondayWith(morning))

    const response = await put(
      mondayWith(morning, { start: '12:45', end: '18:00' }),
    )
    const stored = await get()

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      'days.0.ranges.1.start': 'Se superpone con otro horario del mismo día',
    })
    expect(asHours(stored.body)).toEqual(mondayWith(morning))
  })

  it('rejects more than two ranges in a day', async () => {
    const response = await put(
      mondayWith(morning, { start: '14:00', end: '15:00' }, afternoon),
    )

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      'days.0.ranges': 'Se pueden cargar hasta 2 horarios por día',
    })
  })

  it('requires the seven days', async () => {
    const { days } = mondayWith(morning)

    const missing = await put({ days: days.slice(0, 6) })
    const repeated = await put({ days: [...days.slice(0, 6), days[0]] })
    const empty = await put({})

    expect(asErrors(missing.body)).toHaveProperty('days')
    expect(asErrors(repeated.body)).toHaveProperty('days')
    expect(asErrors(empty.body)).toHaveProperty('days')
  })
})

describe('opening_ranges table', () => {
  const create = (weekday: number, startMinute: number, endMinute: number) =>
    prisma.openingRange.create({ data: { weekday, startMinute, endMinute } })

  it.each([
    [
      'a day that does not exist',
      { weekday: 8, startMinute: 540, endMinute: 600 },
      'weekday_check',
    ],
    [
      'an end before the start',
      { weekday: 1, startMinute: 600, endMinute: 540 },
      'minutes_check',
    ],
    [
      'an end after midnight',
      { weekday: 1, startMinute: 540, endMinute: 1441 },
      'minutes_check',
    ],
  ])('rejects %s', async (_, data, constraint) => {
    await expect(prisma.openingRange.create({ data })).rejects.toThrow(
      constraint,
    )
  })

  it('rejects an overlap in the same day only', async () => {
    await create(1, 540, 780)
    await create(1, 780, 840)
    await create(2, 540, 780)

    await expect(create(1, 600, 660)).rejects.toThrow('overlap_excl')
  })
})
