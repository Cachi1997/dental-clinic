import { describe, expect, it } from 'vitest'
import {
  blockFormSchema,
  emptyBlock,
  toFormValues,
  type BlockFormValues,
} from './block-form'

const cases: [string, Partial<BlockFormValues>, [string, string]][] = [
  [
    'one day',
    { startsOn: '2026-12-25' },
    ['2026-12-25T03:00:00.000Z', '2026-12-26T03:00:00.000Z'],
  ],
  [
    'several days',
    { startsOn: '2027-01-04', endsOn: '2027-01-18' },
    ['2027-01-04T03:00:00.000Z', '2027-01-19T03:00:00.000Z'],
  ],
  [
    'some hours',
    {
      startsOn: '2026-12-24',
      isAllDay: false,
      startTime: '14:00',
      endTime: '17:00',
    },
    ['2026-12-24T17:00:00.000Z', '2026-12-24T20:00:00.000Z'],
  ],
]

describe('blockFormSchema', () => {
  it.each(cases)('turns %s into two moments', (_, values, expected) => {
    const { startsAt, endsAt } = blockFormSchema.parse({
      ...emptyBlock,
      ...values,
    })

    expect([startsAt, endsAt]).toEqual(expected)
  })

  it.each([
    ['startsOn', {}],
    ['endsOn', { startsOn: '2027-01-04', endsOn: '2027-01-03' }],
    [
      'startTime',
      { startsOn: '2027-01-04', isAllDay: false, endTime: '17:00' },
    ],
    [
      'endTime',
      {
        startsOn: '2027-01-04',
        isAllDay: false,
        startTime: '17:00',
        endTime: '14:00',
      },
    ],
  ])('reports a wrong %s', (field, values) => {
    const { error } = blockFormSchema.safeParse({ ...emptyBlock, ...values })

    expect(error?.issues.map(({ path }) => path.join('.'))).toEqual([field])
  })
})

describe('toFormValues', () => {
  it.each(cases)('brings %s back to the form', (_, values, moments) => {
    const [startsAt, endsAt] = moments

    expect(
      toFormValues({
        id: 1,
        startsAt,
        endsAt,
        reason: null,
        practitioner: null,
      }),
    ).toEqual({ ...emptyBlock, ...values })
  })
})
