import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { monthlyReportSchema } from '@dental-clinic/shared'
import { request } from '../../lib/api'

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
