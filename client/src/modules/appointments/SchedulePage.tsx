import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import {
  addDays,
  dateSchema,
  isBlockedBy,
  openingProfileOn,
  today,
  weekOf,
} from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { controlStyle } from '../../components/fields'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useChairs } from '../chairs/chairs.queries'
import { useOpeningProfiles } from '../opening-profiles/opening-profiles.queries'
import { outsideHoursReasons } from '../opening-profiles/outside-hours'
import {
  describeBlock,
  formatOwner,
  formatWhen,
} from '../schedule-blocks/schedule-blocks.format'
import { toneOf } from '../practitioners/practitioner-tones'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { useScheduleBlocks } from '../schedule-blocks/schedule-blocks.queries'
import { PractitionerLegend } from './PractitionerLegend'
import { formatDay, formatDays } from './appointments.format'
import { useAppointments } from './appointments.queries'
import { AppointmentPanel } from './AppointmentPanel'
import { DaySchedule } from './DaySchedule'
import {
  APPOINTMENT_PARAM,
  DAY_PARAM,
  isWeekView,
  newAppointmentUrl,
  scheduleParams,
  scheduleUrl,
} from './schedule-url'
import { WeekSchedule } from './WeekSchedule'

// Without a day in the URL, or with one that is not a date, it shows today.
export function SchedulePage() {
  const [params, setParams] = useSearchParams()
  const date = dateSchema.safeParse(params.get(DAY_PARAM)).data ?? today()
  const isWeek = isWeekView(params)
  const week = weekOf(date)
  const step = isWeek ? 7 : 1

  return (
    <>
      <PageHeader
        title="Agenda"
        actions={
          <Link to={newAppointmentUrl(date, isWeek)} className={primaryButton}>
            Dar turno
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label={isWeek ? 'Semana' : 'Día'} className="flex gap-2">
          <Link
            to={scheduleUrl(addDays(date, -step), { isWeek })}
            aria-label={isWeek ? 'Semana anterior' : 'Día anterior'}
            className={secondaryButton}
          >
            <ChevronLeft className="my-0.5 size-5" />
          </Link>
          <Link
            to={scheduleUrl(today(), { isWeek })}
            className={secondaryButton}
          >
            Hoy
          </Link>
          <Link
            to={scheduleUrl(addDays(date, step), { isWeek })}
            aria-label={isWeek ? 'Semana siguiente' : 'Día siguiente'}
            className={secondaryButton}
          >
            <ChevronRight className="my-0.5 size-5" />
          </Link>
        </nav>
        <input
          type="date"
          aria-label="Ir a la fecha"
          value={date}
          onChange={(event) => {
            const { value } = event.target
            if (value) {
              setParams(scheduleParams(value, { isWeek }), { replace: true })
            }
          }}
          className={controlStyle}
        />
        <p role="status" className="font-medium first-letter:uppercase">
          {isWeek ? formatDays(week[0], week[6]) : formatDay(date)}
        </p>
        <nav
          aria-label="Vista"
          className="ml-auto flex rounded-md border border-line bg-surface p-1"
        >
          {[false, true].map((week) => (
            <Link
              key={String(week)}
              to={scheduleUrl(date, { isWeek: week })}
              aria-current={week === isWeek ? 'page' : undefined}
              className="rounded-sm px-3 py-1 pointer-coarse:px-4 pointer-coarse:py-2.5 text-muted hover:text-ink aria-[current=page]:bg-brand-soft aria-[current=page]:font-medium aria-[current=page]:text-brand-dark"
            >
              {week ? 'Semana' : 'Día'}
            </Link>
          ))}
        </nav>
      </div>

      <Schedule
        date={date}
        dates={isWeek ? week : [date]}
        isWeek={isWeek}
        selectedId={params.get(APPOINTMENT_PARAM)}
        onClose={() =>
          setParams(scheduleParams(date, { isWeek }), { replace: true })
        }
      />
    </>
  )
}

type ScheduleProps = {
  // The chosen day.
  date: string
  // One day, or the seven of a week.
  dates: string[]
  isWeek: boolean
  // The appointment to show in the panel.
  selectedId: string | null
  onClose: () => void
}

function Schedule({ date, dates, isWeek, selectedId, onClose }: ScheduleProps) {
  const [from] = dates
  const to = dates[dates.length - 1]
  const chairs = useChairs()
  const openingProfiles = useOpeningProfiles()
  const appointments = useAppointments(from, to)
  const blocks = useScheduleBlocks(from, to)
  const practitioners = usePractitioners()

  if (
    chairs.data &&
    openingProfiles.data &&
    appointments.data &&
    blocks.data &&
    practitioners.data
  ) {
    const profiles = dates.map((date) =>
      openingProfileOn(openingProfiles.data, date),
    )
    const special = new Set(
      profiles.flatMap((item) => (item && !item.isDefault ? item.name : [])),
    )
    const shown = {
      openingProfiles: openingProfiles.data,
      chairs: chairs.data,
      appointments: appointments.data,
      blocks: blocks.data,
      practitioners: practitioners.data,
    }
    const selected = appointments.data.find(
      ({ id }) => String(id) === selectedId,
    )
    const reasons = selected
      ? outsideHoursReasons(openingProfiles.data, selected)
      : []
    return chairs.data.length > 0 ? (
      <>
        {special.size > 0 && (
          <p className="mb-3 text-sm text-muted">
            Horario: {[...special].join(', ')}
          </p>
        )}
        {blocks.data.length > 0 && (
          <section
            aria-labelledby="blocks-title"
            className="mb-4 rounded-md border border-line bg-surface px-4 py-3"
          >
            <h2 id="blocks-title" className="font-medium">
              Bloqueos de {isWeek ? 'esta semana' : 'este día'}
            </h2>
            <ul>
              {blocks.data.map((block) => (
                <li key={block.id} className="wrap-anywhere">
                  {isWeek
                    ? [formatWhen(block), formatOwner(block), block.reason]
                        .filter(Boolean)
                        .join(' · ')
                    : describeBlock(block)}
                </li>
              ))}
            </ul>
          </section>
        )}
        <PractitionerLegend
          practitioners={practitioners.data}
          appointments={appointments.data}
        />
        {isWeek ? (
          <WeekSchedule date={date} dates={dates} {...shown} />
        ) : (
          <DaySchedule date={date} {...shown} />
        )}
        {selected && (
          <AppointmentPanel
            key={selected.id}
            appointment={selected}
            tone={toneOf(practitioners.data, selected.practitioner.id)}
            warnings={[
              ...blocks.data
                .filter((block) => isBlockedBy(block, selected))
                .map((block) => `Horario bloqueado: ${describeBlock(block)}.`),
              ...(reasons.length > 0
                ? [`Fuera de horario. ${reasons.join(' ')}`]
                : []),
            ]}
            isWeek={isWeek}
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

  const failed = [
    chairs,
    openingProfiles,
    appointments,
    blocks,
    practitioners,
  ].find(({ error }) => error)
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
