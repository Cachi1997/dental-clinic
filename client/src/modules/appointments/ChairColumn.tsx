import { useId } from 'react'
import { Check, TriangleAlert, X } from 'lucide-react'
import { Link } from 'react-router'
import {
  APPOINTMENT_STEP_MINUTES,
  formatMinutes,
  isBlockedBy,
  type Appointment,
  type Chair,
  type OpeningProfile,
  type Practitioner,
  type ScheduleBlock,
} from '@dental-clinic/shared'
import {
  isOpenDuring,
  openRangesOn,
  type MinuteRange,
} from '../opening-profiles/open-ranges'
import { outsideHoursReasons } from '../opening-profiles/outside-hours'
import { toneOf, type Tone } from '../practitioners/practitioner-tones'
import { blockedMinutes } from '../schedule-blocks/schedule-blocks.format'
import { formatTimeRange, statusLabels } from './appointments.format'
import {
  DAY_STEP,
  freeSlots,
  place,
  slotsIn,
  toMinuteRange,
  totalHeight,
  WEEK_STEP,
} from './day-layout'
import { newAppointmentUrl, scheduleUrl } from './schedule-url'

type ChairColumnProps = {
  date: string
  chair: Chair
  openingProfiles: OpeningProfile[]
  // The active ones of that chair and day.
  appointments: Appointment[]
  // The ones that take some time of that day.
  blocks: ScheduleBlock[]
  // To know the color of each one.
  practitioners: Practitioner[]
  // The parts of the day to show.
  visible: MinuteRange[]
  // In the week the columns are narrower and lower.
  isWeek?: boolean
}

// The time of a chair in a day, with each appointment placed and sized by it.
export function ChairColumn({
  date,
  chair,
  openingProfiles,
  appointments,
  blocks,
  practitioners,
  visible,
  isWeek = false,
}: ChairColumnProps) {
  const titleId = useId()
  const step = isWeek ? WEEK_STEP : DAY_STEP
  const open = openRangesOn(openingProfiles, date)
  // The columns are chairs, so the time of a single practitioner is still free
  // for the others.
  const closed = blocks
    .filter(({ practitioner }) => practitioner === null)
    .map((block) => blockedMinutes(block, date))

  const text = isWeek ? 'px-1.5 text-xs leading-5' : 'px-2 text-sm leading-7'

  return (
    <section
      aria-labelledby={titleId}
      className={`flex-1 border-l border-line ${isWeek ? 'min-w-20' : 'min-w-36'}`}
    >
      <h2
        id={titleId}
        className={`flex items-center justify-center border-b border-line ${
          isWeek
            ? 'h-7 text-xs text-muted'
            : 'h-11 bg-brand-soft font-medium text-brand-dark'
        }`}
      >
        Sillón {chair.number}
      </h2>
      <div className="relative" style={{ height: totalHeight(visible, step) }}>
        {slotsIn(visible).map((slot) => {
          const range = { start: slot, end: slot + APPOINTMENT_STEP_MINUTES }
          return (
            closed.some(({ start, end }) => start <= slot && slot < end) && (
              <div
                key={slot}
                className={`absolute inset-x-0 overflow-hidden bg-line/70 text-muted ${text}`}
                style={place(range, visible, step)}
              >
                {slot % 60 === 0 && 'Bloqueado'}
              </div>
            )
          )
        })}
        {/* A shortcut for the mouse. The "Dar turno" button does the same, so
            the keyboard does not have to go through every slot. */}
        {freeSlots(visible, [
          ...closed,
          ...appointments.map(toMinuteRange),
        ]).map((slot) => {
          const time = formatMinutes(slot)
          const range = { start: slot, end: slot + APPOINTMENT_STEP_MINUTES }
          return (
            <Link
              key={slot}
              tabIndex={-1}
              to={newAppointmentUrl(date, isWeek, {
                hora: time,
                sillon: String(chair.id),
              })}
              aria-label={`Dar turno a las ${time} en el sillón ${chair.number}`}
              className={`group absolute inset-x-0 overflow-hidden border-t text-brand hover:bg-brand-soft ${text} ${
                slot % 60 === 0 ? 'border-muted/50' : 'border-line/60'
              } ${isOpenDuring(open, range) ? '' : 'bg-canvas'}`}
              style={place(range, visible, step)}
            >
              <span className="invisible group-hover:visible">+ {time}</span>
            </Link>
          )
        })}

        <ul>
          {appointments.map((appointment) => (
            <AppointmentBlock
              key={appointment.id}
              date={date}
              appointment={appointment}
              tone={toneOf(practitioners, appointment.practitioner.id)}
              mark={
                blocks.some((block) => isBlockedBy(block, appointment))
                  ? 'Horario bloqueado'
                  : outsideHoursReasons(openingProfiles, appointment).length > 0
                    ? 'Fuera de horario'
                    : null
              }
              visible={visible}
              isWeek={isWeek}
            />
          ))}
        </ul>
      </div>
    </section>
  )
}

// As high as the letters next to it.
const iconStyle = 'mr-1 inline size-[1.1em] align-[-0.15em]'

// Filled while it is ahead, and white once it is known what happened.

function AppointmentBlock({
  date,
  appointment,
  tone,
  mark,
  visible,
  isWeek,
}: {
  date: string
  appointment: Appointment
  tone: Tone
  // What is wrong with its time, if anything.
  mark: string | null
  visible: MinuteRange[]
  isWeek: boolean
}) {
  const step = isWeek ? WEEK_STEP : DAY_STEP
  const { patient, practitioner, status } = appointment
  const range = toMinuteRange(appointment)
  const { top, height } = place(range, visible, step)
  const duration = range.end - range.start
  const name = `${patient.lastName}, ${patient.firstName}`
  const details = `${formatTimeRange(appointment)} · ${practitioner.lastName}`
  const happened = status === 'ATTENDED' || status === 'NO_SHOW'
  const statusColor = status === 'ATTENDED' ? 'text-success' : 'text-danger'
  const StatusIcon = status === 'ATTENDED' ? Check : X

  return (
    // A pixel on each side separates it from the ones before and after.
    <li
      className="absolute inset-x-1"
      style={{ top: top + 1, height: height - 1 }}
    >
      <Link
        to={scheduleUrl(date, { isWeek, appointmentId: appointment.id })}
        title={[name, mark, statusLabels[status], details]
          .filter(Boolean)
          .join(' · ')}
        className={`h-full overflow-hidden rounded-sm border-l-4 hover:brightness-95 ${
          isWeek
            ? `block px-1 text-xs ${duration < 30 ? 'leading-[1.1875rem]' : 'pt-0.5'}`
            : `px-2 text-sm ${
                // Everything goes in one line when there is no room for two.
                duration < 30
                  ? 'flex items-center gap-2'
                  : 'block py-1 leading-5'
              }`
        } ${tone.border} ${happened ? 'border-y border-r border-y-line border-r-line bg-surface' : tone.soft}`}
      >
        {isWeek ? (
          <>
            <p className="truncate font-medium">
              {mark && (
                <span className="text-warning">
                  <TriangleAlert className={iconStyle} />
                  <span className="sr-only">{mark}: </span>
                </span>
              )}
              {happened && (
                <span className={statusColor}>
                  <StatusIcon className={iconStyle} />
                  <span className="sr-only">{statusLabels[status]}: </span>
                </span>
              )}
              {name}
            </p>
            {/* The rest is in the panel, and the time at the side. */}
            <p className="truncate text-muted">{practitioner.lastName}</p>
          </>
        ) : (
          <>
            {/* In one line, the name takes the room it needs before the
                details. */}
            <p className="max-w-full shrink-0 truncate font-medium">{name}</p>
            <p className={`text-muted ${duration < 45 ? 'truncate' : ''}`}>
              {mark && (
                <span className="font-medium text-warning">
                  <TriangleAlert className={iconStyle} />
                  {mark} ·{' '}
                </span>
              )}
              {happened && (
                <span className={`font-medium ${statusColor}`}>
                  <StatusIcon className={iconStyle} />
                  {statusLabels[status]}
                  {' · '}
                </span>
              )}
              {details}
            </p>
          </>
        )}
      </Link>
    </li>
  )
}
