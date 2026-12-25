import { z } from 'zod'
import {
  draftInsurerPaymentSchema,
  toCents,
  type DraftInsurerPayment,
  type InsurerClaim,
} from '@dental-clinic/shared'

// The form has a row for every claim, chosen or not.
const rowSchema = z.object({
  treatmentPlanItemId: z.int(),
  // What is left to pay of it.
  due: z.number(),
  isChosen: z.boolean(),
  // NaN is a text that is not a number.
  amount: z.number().or(z.nan()),
  isFinal: z.boolean(),
})

export type PaymentRow = z.infer<typeof rowSchema>

export const messages = {
  invalid: 'Ingresá un monto válido, o 0 si no lo pagó',
  over: 'Es más de lo que falta pagar',
  noItems: 'Marcá los trabajos que incluye el pago',
}

const itemSchema = draftInsurerPaymentSchema.shape.items.element

const toItem = ({ treatmentPlanItemId, amount, isFinal }: PaymentRow) => ({
  treatmentPlanItemId,
  amount,
  isFinal,
})

const amountError = (row: PaymentRow) => {
  if (!itemSchema.safeParse(toItem(row)).success) return messages.invalid
  return row.amount > row.due ? messages.over : null
}

// How much would still be missing after the payment. Null when there is
// nothing to decide: it is not chosen, it is complete, or it is wrong.
export const missingAmount = (row: PaymentRow) =>
  row.isChosen && amountError(row) === null && row.amount < row.due
    ? toCents(row.due - row.amount)
    : null

export const paymentTotal = (rows: PaymentRow[]) =>
  toCents(
    rows
      .filter((row) => row.isChosen && amountError(row) === null)
      .reduce((total, { amount }) => total + amount, 0),
  )

export const paymentFormSchema = z
  .object({
    paidOn: draftInsurerPaymentSchema.shape.paidOn,
    reference: draftInsurerPaymentSchema.shape.reference,
    rows: z.array(
      rowSchema.superRefine((row, context) => {
        const message = row.isChosen ? amountError(row) : null
        if (message) {
          context.addIssue({ code: 'custom', message, path: ['amount'] })
        }
      }),
    ),
  })
  .transform(({ rows, ...payment }): DraftInsurerPayment => ({
    ...payment,
    // The API only receives the ones that are paid.
    items: rows.filter(({ isChosen }) => isChosen).map(toItem),
  }))

export const toRow = ({
  treatmentPlanItemId,
  covered,
  paid,
}: InsurerClaim): PaymentRow => {
  const due = toCents(covered - paid)
  // Most are paid completely, so it is what the amount starts with.
  return {
    treatmentPlanItemId,
    due,
    isChosen: false,
    amount: due,
    isFinal: false,
  }
}

// The API numbers the items that it receives, which are only the chosen ones:
// 'items.0.amount' is 'rows.3.amount' if the first chosen is the fourth row.
export const toRowField = (field: string, rows: PaymentRow[]) =>
  field.replace(/^items\.(\d+)/, (_, position: string) => {
    const chosen = rows.flatMap(({ isChosen }, index) =>
      isChosen ? [index] : [],
    )
    return `rows.${chosen[Number(position)]}`
  })
