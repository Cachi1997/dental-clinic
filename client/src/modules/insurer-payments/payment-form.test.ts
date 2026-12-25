import { describe, expect, it } from 'vitest'
import {
  messages,
  missingAmount,
  paymentFormSchema,
  paymentTotal,
  toRow,
  toRowField,
  type PaymentRow,
} from './payment-form'

const row = (overrides: Partial<PaymentRow> = {}): PaymentRow => ({
  treatmentPlanItemId: 1,
  due: 5000,
  isChosen: true,
  amount: 5000,
  isFinal: false,
  ...overrides,
})

const parse = (rows: PaymentRow[]) =>
  paymentFormSchema.safeParse({ paidOn: '2026-03-01', reference: '', rows })

it('starts with what is left to pay, without choosing it', () => {
  const claim = {
    treatmentPlanItemId: 7,
    treatmentPlanId: 1,
    performedOn: '2026-03-01',
    procedure: { id: 1, name: 'Limpieza' },
    patient: { id: 1, firstName: 'Ana', lastName: 'Pérez' },
    insurancePlan: { id: 1, code: '310' },
    covered: 0.3,
    paid: 0.1,
    isDisputed: true,
  }
  expect(toRow(claim)).toEqual(
    row({ treatmentPlanItemId: 7, due: 0.2, amount: 0.2, isChosen: false }),
  )
})

describe('paymentFormSchema', () => {
  it('sends only the chosen ones, also the rejected', () => {
    const { data } = parse([
      row({ isChosen: false, amount: NaN }),
      row({ treatmentPlanItemId: 2, amount: 0, isFinal: true }),
    ])

    expect(data).toEqual({
      paidOn: '2026-03-01',
      reference: null,
      items: [{ treatmentPlanItemId: 2, amount: 0, isFinal: true }],
    })
  })

  it.each([
    [NaN, messages.invalid],
    [-1, messages.invalid],
    [1.005, messages.invalid],
    [5000.01, messages.over],
  ])('rejects %s next to its row', (amount, message) => {
    const { error } = parse([row(), row({ amount })])

    expect(error?.issues).toMatchObject([
      { path: ['rows', 1, 'amount'], message },
    ])
  })
})

it('adds only what is chosen and valid', () => {
  const rows = [
    row({ amount: 0.1 }),
    row({ amount: 0.2 }),
    row({ isChosen: false }),
    row({ amount: NaN }),
  ]
  expect(paymentTotal(rows)).toBe(0.3)
})

it.each([
  [4000.5, true, 999.5],
  [0, true, 5000],
  [5000, true, null],
  [6000, true, null],
  [NaN, true, null],
  [4000, false, null],
])('with %s and chosen %s, misses %s', (amount, isChosen, missing) => {
  expect(missingAmount(row({ amount, isChosen }))).toBe(missing)
})

it('finds the row of an error of the API', () => {
  const rows = [
    row({ isChosen: false }),
    row(),
    row({ isChosen: false }),
    row(),
  ]
  expect(toRowField('items.1.amount', rows)).toBe('rows.3.amount')
  expect(toRowField('paidOn', rows)).toBe('paidOn')
})
