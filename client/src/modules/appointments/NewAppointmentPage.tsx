import { Link, useNavigate, useSearchParams } from 'react-router'
import { clinicDate, dateSchema, today } from '@dental-clinic/shared'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useChairs } from '../chairs/chairs.queries'
import { useOpeningProfiles } from '../opening-profiles/opening-profiles.queries'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { useProcedures } from '../procedures/procedures.queries'
import { useCreateAppointment } from './appointments.queries'
import { AppointmentForm } from './AppointmentForm'
import { DAY_PARAM, isWeekView, scheduleUrl } from './schedule-url'

const DEFAULT_DURATION = 30

// The schedule sends the day, the time and the chair of the free slot that was
// clicked: /agenda/nuevo?fecha=2026-12-22&hora=10:00&sillon=1
export function NewAppointmentPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const chairs = useChairs()
  const practitioners = usePractitioners()
  const procedures = useProcedures()
  const openingProfiles = useOpeningProfiles()
  const { mutateAsync: createAppointment } = useCreateAppointment()
  const date = dateSchema.safeParse(params.get(DAY_PARAM)).data ?? today()
  const isWeek = isWeekView(params)

  const header = (
    <PageHeader
      title="Dar turno"
      back={{ to: scheduleUrl(date, { isWeek }), label: 'Agenda' }}
    />
  )

  // The form starts when the options are there, so the selects can show the
  // values they begin with.
  if (
    !chairs.data ||
    !practitioners.data ||
    !procedures.data ||
    !openingProfiles.data
  ) {
    const failed = [chairs, practitioners, procedures, openingProfiles].find(
      ({ error }) => error,
    )
    return (
      <>
        {header}
        {failed?.error ? (
          <QueryError
            error={failed.error}
            isRetrying={failed.isFetching}
            onRetry={() => void failed.refetch()}
          />
        ) : (
          <Loading>Cargando…</Loading>
        )}
      </>
    )
  }

  const active = practitioners.data.filter(({ isActive }) => isActive)
  const chair = chairs.data.find(
    ({ id }) => String(id) === params.get('sillon'),
  )

  return (
    <>
      {header}
      {active.length === 0 || chairs.data.length === 0 ? (
        <p>
          Para dar turnos hace falta al menos un{' '}
          <Link to="/profesionales" className="text-brand underline">
            profesional activo
          </Link>{' '}
          y un{' '}
          <Link to="/sillones" className="text-brand underline">
            sillón
          </Link>
          .
        </p>
      ) : (
        <AppointmentForm
          practitioners={active}
          chairs={chairs.data}
          procedures={procedures.data.filter(({ isActive }) => isActive)}
          openingProfiles={openingProfiles.data}
          defaultValues={{
            chairId: chair?.id,
            procedures: [],
            date,
            time: params.get('hora') ?? '',
            duration: DEFAULT_DURATION,
          }}
          cancelTo={scheduleUrl(date, { isWeek })}
          onSave={async (draft) => {
            const { startsAt } = await createAppointment(draft)
            await navigate(scheduleUrl(clinicDate(startsAt), { isWeek }), {
              replace: true,
            })
          }}
        />
      )}
    </>
  )
}
