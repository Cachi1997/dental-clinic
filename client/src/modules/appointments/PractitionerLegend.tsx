import type { Appointment, Practitioner } from '@dental-clinic/shared'
import { toneOf } from '../practitioners/practitioner-tones'
import { isCancelled } from './appointments.format'

type PractitionerLegendProps = {
  practitioners: Practitioner[]
  appointments: Appointment[]
}

// Whose is each color, only of the ones that can be seen.
export function PractitionerLegend({
  practitioners,
  appointments,
}: PractitionerLegendProps) {
  const shown = new Set(
    appointments
      .filter((item) => !isCancelled(item))
      .map(({ practitioner }) => practitioner.id),
  )
  if (shown.size === 0) return null

  return (
    <ul
      aria-label="Colores de los profesionales"
      className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm"
    >
      {practitioners
        .filter(({ id }) => shown.has(id))
        .map(({ id, firstName, lastName }) => (
          <li key={id} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`size-3 rounded-full ${toneOf(practitioners, id).solid}`}
            />
            {lastName}, {firstName}
          </li>
        ))}
    </ul>
  )
}
