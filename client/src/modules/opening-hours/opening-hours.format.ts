import { formatMinutes, type OpeningDay } from '@dental-clinic/shared'
import type { MinuteRange } from './open-ranges'

export const weekdayNames: Record<OpeningDay['weekday'], string> = {
  1: 'lunes',
  2: 'martes',
  3: 'miércoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sábado',
  7: 'domingo',
}

// 'de 09:00 a 13:00 y de 17:00 a 21:00'
export const formatRanges = (ranges: MinuteRange[]) =>
  new Intl.ListFormat('es').format(
    ranges.map(
      ({ start, end }) => `de ${formatMinutes(start)} a ${formatMinutes(end)}`,
    ),
  )
