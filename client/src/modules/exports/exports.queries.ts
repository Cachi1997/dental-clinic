import { useMutation } from '@tanstack/react-query'
import { clinicExportSchema, today } from '@dental-clinic/shared'
import { request } from '../../lib/api'

// Asks for everything, writes the file in the browser and saves it.
export const useDownloadExport = () =>
  useMutation({
    mutationFn: async () => {
      const data = await request('/exports', clinicExportSchema)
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
