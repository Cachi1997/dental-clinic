import { Link, useSearchParams } from 'react-router'
import {
  addDays,
  dateSchema,
  isBlockedBy,
  openingProfileOn,
  today,
} from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useChairs } from '../chairs/chairs.queries'
import { useOpeningProfiles } from '../opening-profiles/opening-profiles.queries'
import { outsideHoursReasons } from '../opening-profiles/outside-hours'
import { describeBlock } from '../schedule-blocks/schedule-blocks.format'
import { useDayBlocks } from '../schedule-blocks/schedule-blocks.queries'
import { formatDay } from './appointments.format'
import { useDayAppointments } from './appointments.queries'
import { AppointmentPanel } from './AppointmentPanel'
import { DaySchedule } from './DaySchedule'
import { APPOINTMENT_PARAM, DAY_PARAM, scheduleUrl } from './schedule-url'

// Without a day in the URL, or with one that is not a date, it shows today.
export function SchedulePage() {
  const [params, setParams] = useSearchParams()
  const date = dateSchema.safeParse(params.get(DAY_PARAM)).data ?? today()

  return (
    <>
      <PageHeader
        title="Agenda"
        actions={
          <Link to={`nuevo?${DAY_PARAM}=${date}`} className={primaryButton}>
            Dar turno
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label="Día" className="flex gap-2">
          <Link
            to={scheduleUrl(addDays(date, -1))}
            aria-label="Día anterior"
            className={secondaryButton}
          >
            ←
          </Link>
          <Link to="/agenda" className={secondaryButton}>
            Hoy
          </Link>
          <Link
            to={scheduleUrl(addDays(date, 1))}
            aria-label="Día siguiente"
            className={secondaryButton}
          >
            →
          </Link>
        </nav>
        <input
          type="date"
          aria-label="Ir a la fecha"
          value={date}
          onChange={(event) => {
            const { value } = event.target
            if (value) setParams({ [DAY_PARAM]: value }, { replace: true })
          }}
          className="rounded-md border border-muted bg-surface px-3 py-2"
        />
        <p role="status" className="font-medium first-letter:uppercase">
          {formatDay(date)}
        </p>
      </div>

      <Day
        date={date}
        selectedId={params.get(APPOINTMENT_PARAM)}
        onClose={() => setParams({ [DAY_PARAM]: date }, { replace: true })}
      />
    </>
  )
}

type DayProps = {
  date: string
  // The appointment to show in the panel.
  selectedId: string | null
  onClose: () => void
}

function Day({ date, selectedId, onClose }: DayProps) {
  const chairs = useChairs()
  const openingProfiles = useOpeningProfiles()
  const appointments = useDayAppointments(date)
  const blocks = useDayBlocks(date)

  if (chairs.data && openingProfiles.data && appointments.data && blocks.data) {
    const profile = openingProfileOn(openingProfiles.data, date)
    const selected = appointments.data.find(
      ({ id }) => String(id) === selectedId,
    )
    const reasons = selected
      ? outsideHoursReasons(openingProfiles.data, selected)
      : []
    return chairs.data.length > 0 ? (
      <>
        {profile && !profile.isDefault && (
          <p className="mb-3 text-sm text-muted">Horario: {profile.name}</p>
        )}
        {blocks.data.length > 0 && (
          <section
            aria-labelledby="blocks-title"
            className="mb-4 rounded-md border border-line bg-surface px-4 py-3"
          >
            <h2 id="blocks-title" className="font-medium">
              Bloqueos de este día
            </h2>
            <ul>
              {blocks.data.map((block) => (
                <li key={block.id} className="wrap-anywhere">
                  {describeBlock(block)}
                </li>
              ))}
            </ul>
          </section>
        )}
        <DaySchedule
          date={date}
          openingProfiles={openingProfiles.data}
          chairs={chairs.data}
          appointments={appointments.data}
          blocks={blocks.data}
        />
        {selected && (
          <AppointmentPanel
            key={selected.id}
            appointment={selected}
            warnings={[
              ...blocks.data
                .filter((block) => isBlockedBy(block, selected))
                .map((block) => `Horario bloqueado: ${describeBlock(block)}.`),
              ...(reasons.length > 0
                ? [`Fuera de horario. ${reasons.join(' ')}`]
                : []),
            ]}
            onClose={onClose}
          />
        )}
      </>
    ) : (
      <p>
        Para usar la agenda, primero cargá los{' '}
        <Link to="/sillones" className="text-brand underline">
          sillones
        </Link>
        .
      </p>
    )
  }

  const failed = [chairs, openingProfiles, appointments, blocks].find(
    ({ error }) => error,
  )
  return failed?.error ? (
    <QueryError
      error={failed.error}
      isRetrying={failed.isFetching}
      onRetry={() => void failed.refetch()}
    />
  ) : (
    <Loading>Cargando agenda…</Loading>
  )
}
