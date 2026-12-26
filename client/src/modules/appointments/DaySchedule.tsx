import { Link } from 'react-router'
import {
  APPOINTMENT_STEP_MINUTES,
  clinicTime,
  type Appointment,
  type Chair,
  type OpeningProfile,
  type Practitioner,
  type ScheduleBlock,
} from '@dental-clinic/shared'
import { touchArea } from '../../components/button-styles'
import { openRangesOn } from '../opening-profiles/open-ranges'
import { isCancelled, statusLabels } from './appointments.format'
import { ChairColumn } from './ChairColumn'
import { DAY_STEP, toMinuteRange, visibleRanges } from './day-layout'
import { scheduleUrl } from './schedule-url'
import { ScheduleGrid } from './ScheduleGrid'

type DayScheduleProps = {
  date: string
  openingProfiles: OpeningProfile[]
  chairs: Chair[]
  appointments: Appointment[]
  // The ones that take some time of that day.
  blocks: ScheduleBlock[]
  practitioners: Practitioner[]
}

// One column per chair.
export function DaySchedule({
  date,
  openingProfiles,
  chairs,
  appointments,
  blocks,
  practitioners,
}: DayScheduleProps) {
  const open = openRangesOn(openingProfiles, date)
  // Cancelled appointments free their time, so another one can take their place
  // in the column. They are listed apart.
  const active = appointments.filter((item) => !isCancelled(item))
  const cancelled = appointments.filter(isCancelled)
  const visible = visibleRanges(open, active.map(toMinuteRange))

  return (
    <>
      {open.length === 0 && (
        <p className="mb-4">El consultorio no abre este día.</p>
      )}
      {visible.length > 0 && (
        <ScheduleGrid
          visible={visible}
          step={DAY_STEP}
          header={2.75}
          timesEvery={APPOINTMENT_STEP_MINUTES}
        >
          {chairs.map((chair) => (
            <ChairColumn
              key={chair.id}
              date={date}
              chair={chair}
              openingProfiles={openingProfiles}
              appointments={active.filter((item) => item.chair.id === chair.id)}
              blocks={blocks}
              practitioners={practitioners}
              visible={visible}
            />
          ))}
        </ScheduleGrid>
      )}

      {cancelled.length > 0 && (
        <section aria-labelledby="cancelled-title" className="mt-8">
          <h2 id="cancelled-title" className="mb-2 font-semibold">
            Cancelados
          </h2>
          <ul className="space-y-1 text-muted">
            {cancelled.map((appointment) => (
              <li key={appointment.id}>
                <Link
                  to={scheduleUrl(date, { appointmentId: appointment.id })}
                  className={`hover:underline ${touchArea}`}
                >
                  {clinicTime(appointment.startsAt)} ·{' '}
                  {appointment.patient.lastName},{' '}
                  {appointment.patient.firstName} ·{' '}
                  {statusLabels[appointment.status]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
