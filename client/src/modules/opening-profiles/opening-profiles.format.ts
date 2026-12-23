import {
  formatMinutes,
  type OpeningDay,
  type OpeningProfile,
} from '@dental-clinic/shared'
import { formatDate } from '../../lib/format-date'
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

// When a profile is used.
export const formatUse = (
  { isDefault, startsOn, endsOn }: OpeningProfile,
  today: string,
) => {
  if (isDefault) return 'Por defecto: se usa cuando no hay otro con fechas'
  if (!startsOn || !endsOn) return 'Guardado, sin usar'
  const dates = `Del ${formatDate(startsOn)} al ${formatDate(endsOn)}`
  return endsOn < today ? `${dates} (terminó)` : dates
}
