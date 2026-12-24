import { z } from 'zod'
import {
  draftCoveragesSchema,
  type Coverage,
  type DraftCoverages,
  type Procedure,
} from '@dental-clinic/shared'

export const coverageKinds = ['none', 'percentage', 'amount'] as const
export type CoverageKind = (typeof coverageKinds)[number]

// The form has a row for every procedure, covered or not, with a single value.
const rowSchema = z.object({
  procedureId: z.int(),
  kind: z.enum(coverageKinds),
  // NaN is a text that is not a number.
  value: z.number().or(z.nan()).nullable(),
})

export type CoverageRow = z.infer<typeof rowSchema>

export const messages = {
  percentage: 'Tiene que ser entre 0 y 100',
  amount: 'Tiene que ser mayor que 0',
}

export const toCoverage = ({
  kind,
  value,
}: Omit<CoverageRow, 'procedureId'>) => ({
  coveragePercentage: kind === 'percentage' ? value : null,
  coverageAmount: kind === 'amount' ? value : null,
})

// The rules are the ones of the API, applied to each row to show the error in
// its place.
const itemSchema = draftCoveragesSchema.shape.coverages.element

export const isValidRow = (row: CoverageRow) =>
  row.kind === 'none' ||
  itemSchema.safeParse({ procedureId: row.procedureId, ...toCoverage(row) })
    .success

export const coverageFormSchema = z
  .object({
    rows: z.array(
      rowSchema.superRefine((row, context) => {
        if (row.kind !== 'none' && !isValidRow(row)) {
          context.addIssue({
            code: 'custom',
            message: messages[row.kind],
            path: ['value'],
          })
        }
      }),
    ),
  })
  .transform(({ rows }): DraftCoverages => ({
    // The API only receives the procedures that are covered.
    coverages: rows
      .filter(({ kind }) => kind !== 'none')
      .map((row) => ({ procedureId: row.procedureId, ...toCoverage(row) })),
  }))

export const toRow = (
  { id }: Procedure,
  coverages: Coverage[],
): CoverageRow => {
  const coverage = coverages.find(({ procedure }) => procedure.id === id)
  if (!coverage) return { procedureId: id, kind: 'none', value: null }
  return coverage.coveragePercentage !== null
    ? {
        procedureId: id,
        kind: 'percentage',
        value: coverage.coveragePercentage,
      }
    : { procedureId: id, kind: 'amount', value: coverage.coverageAmount }
}

// The same percentage for every procedure, also for the ones that had an
// amount.
export const withPercentage = (
  rows: CoverageRow[],
  value: number,
): CoverageRow[] =>
  rows.map(({ procedureId }) => ({ procedureId, kind: 'percentage', value }))
