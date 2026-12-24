import type { OpeningProfile } from '@dental-clinic/shared'
import { QueryError } from '../../components/QueryStatus'
import { AffectedAppointments } from '../appointments/AffectedAppointments'
import { useUpcomingAppointments } from '../appointments/appointments.queries'
import { findOutsideHours } from './outside-hours'

type OutsideHoursNoticeProps = {
  profiles: OpeningProfile[]
  practitionerId: number | null
}

// Changing the hours does not move the appointments that were already given.
// This lists the ones left out, so somebody can call the patients.
export function OutsideHoursNotice({
  profiles,
  practitionerId,
}: OutsideHoursNoticeProps) {
  const { data, error, isFetching, refetch } = useUpcomingAppointments()

  if (!data) {
    return error ? (
      <div className="mb-5">
        <p>No se pudo revisar si quedaron turnos fuera de horario.</p>
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      </div>
    ) : null
  }

  const outside = findOutsideHours(profiles, data, practitionerId)

  return (
    <div className={outside.length > 0 ? 'mb-5' : ''}>
      <AffectedAppointments
        title={
          outside.length === 1
            ? 'Hay 1 turno fuera de horario. Sigue en la agenda.'
            : `Hay ${outside.length} turnos fuera de horario. Siguen en la agenda.`
        }
        items={outside.map(({ appointment, reasons }) => ({
          appointment,
          detail: reasons.join(' '),
        }))}
        showsPractitioner={practitionerId === null}
      />
    </div>
  )
}
