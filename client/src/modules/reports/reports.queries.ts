import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { monthlyReportSchema, patientDebtSchema } from '@dental-clinic/shared'
import { request } from '../../lib/api'

const debtsSchema = patientDebtSchema.array()

export const useMonthlyReport = (month: string) =>
  useQuery({
    queryKey: ['reports', 'monthly', { month }],
    queryFn: async () => ({
      ...(await request(
        `/reports/monthly?${new URLSearchParams({ month })}`,
        monthlyReportSchema,
      )),
      month,
    }),
    placeholderData: keepPreviousData,
    // Almost anything done in the app changes it.
    staleTime: 0,
  })

export const useDebts = () =>
  useQuery({
    queryKey: ['reports', 'debts'],
    queryFn: () => request('/reports/debts', debtsSchema),
    staleTime: 0,
  })
