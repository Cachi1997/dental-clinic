import { Link } from 'react-router'
import {
  APPOINTMENT_STEP_MINUTES,
  clinicTime,
  formatMinutes,
  isBlockedBy,
  type Appointment,
  type AppointmentStatus,
  type Chair,
  type OpeningProfile,
  type ScheduleBlock,
} from '@dental-clinic/shared'
import {
  isOpenDuring,
  openRangesOn,
  type MinuteRange,
} from '../opening-profiles/open-ranges'
import { outsideHoursReasons } from '../opening-profiles/outside-hours'
import { blockedMinutes } from '../schedule-blocks/schedule-blocks.format'
import {
  formatTimeRange,
  isCancelled,
  statusLabels,
} from './appointments.format'
import {
  freeSlots,
  gapsBetween,
  place,
  slotsIn,
  toMinuteRange,
  totalHeight,
  visibleRanges,
} from './day-layout'
import { scheduleUrl } from './schedule-url'

type DayScheduleProps = {
  date: string
  openingProfiles: OpeningProfile[]
  chairs: Chair[]
  appointments: Appointment[]
  // The ones that take some time of that day.
  blocks: ScheduleBlock[]
}

// One column per chair, with each appointment placed and sized by its time.
export function DaySchedule({
  date,
  openingProfiles,
  chairs,
  appointments,
  blocks,
}: DayScheduleProps) {
  const open = openRangesOn(openingProfiles, date)
  // Cancelled appointments free their time, so another one can take their place
  // in the column. They are listed apart.
  const active = appointments.filter((item) => !isCancelled(item))
  const cancelled = appointments.filter(isCancelled)
  const visible = visibleRanges(open, active.map(toMinuteRange))
  const height = totalHeight(visible)

  return (
    <>
      {open.length === 0 && (
        <p className="mb-4">El consultorio no abre este día.</p>
      )}
      {visible.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <div className="relative flex min-w-fit">
            <div aria-hidden="true" className="w-12 shrink-0">
              <div className="h-11 border-b border-line" />
              <div className="relative" style={{ height }}>
                {slotsIn(visible).map((slot) => (
                  <span
                    key={slot}
                    className={`absolute right-2 pt-0.5 text-xs tabular-nums ${
                      slot % 60 === 0 ? 'font-semibold' : 'text-muted'
                    }`}
                    style={{
                      top: place({ start: slot, end: slot }, visible).top,
                    }}
                  >
                    {formatMinutes(slot)}
                  </span>
                ))}
              </div>
            </div>
            {chairs.map((chair) => (
              <ChairColumn
                key={chair.id}
                date={date}
                openingProfiles={openingProfiles}
                open={open}
                chair={chair}
                appointments={active.filter(
                  (item) => item.chair.id === chair.id,
                )}
                blocks={blocks}
                visible={visible}
                height={height}
              />
            ))}
            {gapsBetween(visible).map((gap) => {
              const { top, height } = place(gap, visible)
              return (
                <p
                  key={gap.start}
                  className="absolute inset-x-0 flex items-center justify-center border-y border-line bg-canvas text-sm text-muted"
                  // Below the row with the names of the chairs.
                  style={{ top: `calc(2.75rem + ${top}px)`, height }}
                >
                  Cerrado de {formatMinutes(gap.start)} a{' '}
                  {formatMinutes(gap.end)}
                </p>
              )
            })}
          </div>
        </div>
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
                  to={scheduleUrl(date, appointment.id)}
                  className="hover:underline"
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

type ChairColumnProps = Omit<DayScheduleProps, 'chairs'> & {
  chair: Chair
  // When the clinic opens that day.
  open: MinuteRange[]
  visible: MinuteRange[]
  height: number
}

function ChairColumn({
  date,
  openingProfiles,
  open,
  chair,
  appointments,
  blocks,
  visible,
  height,
}: ChairColumnProps) {
  const titleId = `chair-${chair.id}`
  // The columns are chairs, so the time of a single practitioner is still free
  // for the others.
  const closed = blocks
    .filter(({ practitioner }) => practitioner === null)
    .map((block) => blockedMinutes(block, date))

  return (
    <section
      aria-labelledby={titleId}
      className="min-w-36 flex-1 border-l border-line"
    >
      <h2
        id={titleId}
        className="flex h-11 items-center justify-center border-b border-line font-medium"
      >
        Sillón {chair.number}
      </h2>
      <div className="relative" style={{ height }}>
        {slotsIn(visible).map((slot) => {
          const range = { start: slot, end: slot + APPOINTMENT_STEP_MINUTES }
          return (
            closed.some(({ start, end }) => start <= slot && slot < end) && (
              <div
                key={slot}
                className="absolute inset-x-0 bg-line/70 px-2 text-sm leading-7 text-muted"
                style={place(range, visible)}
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
              to={`nuevo?${new URLSearchParams({
                fecha: date,
                hora: time,
                sillon: String(chair.id),
              })}`}
              aria-label={`Dar turno a las ${time} en el sillón ${chair.number}`}
              className={`group absolute inset-x-0 border-t px-2 text-sm leading-7 text-brand hover:bg-brand-soft ${
                slot % 60 === 0 ? 'border-muted/50' : 'border-line/60'
              } ${isOpenDuring(open, range) ? '' : 'bg-canvas'}`}
              style={place(range, visible)}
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
              mark={
                blocks.some((block) => isBlockedBy(block, appointment))
                  ? 'Horario bloqueado'
                  : outsideHoursReasons(openingProfiles, appointment).length > 0
                    ? 'Fuera de horario'
                    : null
              }
              visible={visible}
            />
          ))}
        </ul>
      </div>
    </section>
  )
}

const blockStyles: Partial<Record<AppointmentStatus, string>> = {
  SCHEDULED: 'border-brand bg-brand-soft',
  ATTENDED: 'border-muted bg-canvas',
  NO_SHOW: 'border-danger bg-canvas',
}

function AppointmentBlock({
  date,
  appointment,
  mark,
  visible,
}: {
  date: string
  appointment: Appointment
  // What is wrong with its time, if anything.
  mark: string | null
  visible: MinuteRange[]
}) {
  const { patient, practitioner, status } = appointment
  const range = toMinuteRange(appointment)
  const { top, height } = place(range, visible)
  const duration = range.end - range.start
  const name = `${patient.lastName}, ${patient.firstName}`
  const details = [
    status !== 'SCHEDULED' && statusLabels[status],
    formatTimeRange(appointment),
    practitioner.lastName,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    // A pixel on each side separates it from the ones before and after.
    <li
      className="absolute inset-x-1"
      style={{ top: top + 1, height: height - 1 }}
    >
      <Link
        to={scheduleUrl(date, appointment.id)}
        title={[name, mark, details].filter(Boolean).join(' · ')}
        className={`h-full overflow-hidden rounded-sm border-l-4 px-2 text-sm hover:brightness-95 ${
          // Everything goes in one line when there is no room for two.
          duration < 30 ? 'flex items-center gap-2' : 'block py-1 leading-5'
        } ${blockStyles[status] ?? ''}`}
      >
        {/* In one line, the name takes the room it needs before the details. */}
        <p className="max-w-full shrink-0 truncate font-medium">{name}</p>
        <p className={`text-muted ${duration < 45 ? 'truncate' : ''}`}>
          {mark && <span className="font-medium text-warning">{mark} · </span>}
          {details}
        </p>
      </Link>
    </li>
  )
}
