import { useNavigate, useParams, useSearchParams } from 'react-router'
import { clinicDate, clinicTime } from '@dental-clinic/shared'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useChairs } from '../chairs/chairs.queries'
import { useOpeningProfiles } from '../opening-profiles/opening-profiles.queries'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { useProcedures } from '../procedures/procedures.queries'
import { getDuration } from './appointments.format'
import { useAppointment, useUpdateAppointment } from './appointments.queries'
import { AppointmentForm } from './AppointmentForm'
import { isWeekView, scheduleUrl } from './schedule-url'

export function EditAppointmentPage() {
  const id = Number(useParams().appointmentId)
  const isWeek = isWeekView(useSearchParams()[0])
  const navigate = useNavigate()
  const appointment = useAppointment(id)
  const chairs = useChairs()
  const practitioners = usePractitioners()
  const procedures = useProcedures()
  const openingProfiles = useOpeningProfiles()
  const { mutateAsync: updateAppointment } = useUpdateAppointment(id)

  const { data } = appointment
  const back = data
    ? scheduleUrl(clinicDate(data.startsAt), { isWeek, appointmentId: id })
    : '/agenda'
  const failed = [
    appointment,
    chairs,
    practitioners,
    procedures,
    openingProfiles,
  ].find(({ error }) => error)

  return (
    <>
      <PageHeader title="Editar turno" back={{ to: back, label: 'Agenda' }} />
      {/* The form copies the data once, when it appears, so it waits for the
          current version instead of starting from a cached one. */}
      {data &&
      appointment.isFetchedAfterMount &&
      chairs.data &&
      practitioners.data &&
      procedures.data &&
      openingProfiles.data ? (
        <AppointmentForm
          // The appointment keeps its practitioner and its procedures after they
          // are deactivated.
          practitioners={practitioners.data.filter(
            (item) => item.isActive || item.id === data.practitioner.id,
          )}
          chairs={chairs.data}
          procedures={procedures.data.filter(
            (item) =>
              item.isActive ||
              data.procedures.some(({ procedure }) => procedure.id === item.id),
          )}
          openingProfiles={openingProfiles.data}
          patient={data.patient}
          defaultValues={{
            patientId: data.patient.id,
            practitionerId: data.practitioner.id,
            chairId: data.chair.id,
            procedures: data.procedures.map(({ procedure, quantity }) => ({
              procedureId: procedure.id,
              quantity,
            })),
            date: clinicDate(data.startsAt),
            time: clinicTime(data.startsAt),
            duration: getDuration(data),
          }}
          cancelTo={back}
          onSave={async (draft) => {
            const { startsAt } = await updateAppointment(draft)
            await navigate(scheduleUrl(clinicDate(startsAt), { isWeek }), {
              replace: true,
            })
          }}
        />
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando turno…</Loading>
      )}
    </>
  )
}
