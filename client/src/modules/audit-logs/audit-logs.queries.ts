import { useInfiniteQuery } from '@tanstack/react-query'
import { auditPageSchema, type AuditTable } from '@dental-clinic/shared'
import { request } from '../../lib/api'

export type AuditFilters = {
  table: AuditTable | null
  recordId: string | null
  onlyExports: boolean
}

export const useAuditLogs = ({ table, recordId, onlyExports }: AuditFilters) =>
  useInfiniteQuery({
    queryKey: ['audit-logs', { table, recordId, onlyExports }],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams()
      if (table) query.set('table', table)
      if (recordId) query.set('recordId', recordId)
      if (onlyExports) query.set('action', 'EXPORT')
      if (pageParam) query.set('before', String(pageParam))
      return request(`/audit-logs?${query}`, auditPageSchema)
    },
    initialPageParam: 0,
    // Each page starts after the last change of the one before.
    getNextPageParam: ({ logs, hasMore }) =>
      hasMore ? logs.at(-1)?.id : undefined,
    // Anything done in the app adds changes.
    staleTime: 0,
  })
