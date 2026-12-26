import { useMutation, useQuery } from '@tanstack/react-query'
import {
  clinicExportSchema,
  historyExportSchema,
  today,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

// Asks for everything, writes the file in the browser and saves it.
export const useDownloadExport = () =>
  useMutation({
    mutationFn: async () => {
      const data = await request('/exports/clinic', clinicExportSchema, {
        method: 'POST',
      })
      // Loaded only when somebody exports, which is not often.
      const [{ default: writeExcelFile }, { toSheets }] = await Promise.all([
        import('write-excel-file/browser'),
        import('./export-sheets'),
      ])
      await writeExcelFile(toSheets(data)).toFile(`consultorio-${today()}.xlsx`)
    },
    // Nothing else needs this data.
    gcTime: 0,
  })

// The API logs each copy, so it is asked for once each time that the page is
// opened: not again when coming back to the window, and never from memory.
export const useHistoryExport = (patientId: number) =>
  useQuery({
    queryKey: ['history-export', patientId],
    queryFn: () =>
      request(`/exports/patients/${patientId}/history`, historyExportSchema, {
        method: 'POST',
      }),
    staleTime: Infinity,
    gcTime: 0,
  })
