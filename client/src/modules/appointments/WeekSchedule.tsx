import { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router'
import {
  clinicDate,
  today,
  weekdayOf,
  type Appointment,
  type Chair,
  type OpeningProfile,
  type Practitioner,
  type ScheduleBlock,
} from '@dental-clinic/shared'
import { mergeRanges, openRangesOn } from '../opening-profiles/open-ranges'
import { touchesDay } from '../schedule-blocks/schedule-blocks.format'
import { formatDay, formatShortDay, isCancelled } from './appointments.format'
import { ChairColumn } from './ChairColumn'
import { toMinuteRange, visibleRanges, WEEK_STEP } from './day-layout'
import { scheduleUrl } from './schedule-url'
import { ScheduleGrid } from './ScheduleGrid'

type WeekScheduleProps = {
  // The chosen day.
  date: string
  // From Monday to Sunday.
  dates: string[]
  openingProfiles: OpeningProfile[]
  chairs: Chair[]
  appointments: Appointment[]
  blocks: ScheduleBlock[]
  practitioners: Practitioner[]
}

// The days side by side, each one with a column per chair. The cancelled
// appointments are only in the view of the day.
export function WeekSchedule({
  date: chosen,
  dates,
  openingProfiles,
  chairs,
  appointments,
  blocks,
  practitioners,
}: WeekScheduleProps) {
  const chosenRef = useRef<HTMLDivElement>(null)

  // On a small screen the days do not fit: it starts with the chosen one next to
  // the hours, which are 3rem wide.
  useLayoutEffect(() => {
    const day = chosenRef.current
    const scroller = day?.offsetParent?.parentElement
    if (day && scroller) scroller.scrollLeft = day.offsetLeft - 48
  }, [chosen])

  const active = appointments.filter((item) => !isCancelled(item))
  const days = dates
    .map((date) => {
      const ofDay = active.filter((item) => clinicDate(item.startsAt) === date)
      return {
        date,
        appointments: ofDay,
        visible: visibleRanges(
          openRangesOn(openingProfiles, date),
          ofDay.map(toMinuteRange),
        ),
      }
    })
    // The clinic does not usually open on Sunday, so it only takes room when
    // there is something to show.
    .filter(({ date, visible }) => weekdayOf(date) < 7 || visible.length > 0)
  // All the days share the hours at the side.
  const visible = mergeRanges(days.flatMap((day) => day.visible))

  if (visible.length === 0) return <p>El consultorio no abre esta semana.</p>

  return (
    // The page takes all the width of the screen.
    <div data-wide>
      <ScheduleGrid
        visible={visible}
        step={WEEK_STEP}
        header={4}
        timesEvery={60}
      >
        {days.map((day) => (
          <div
            key={day.date}
            ref={day.date === chosen ? chosenRef : undefined}
            className="flex flex-1 flex-col border-l border-muted/50"
          >
            <h2 className="h-9 border-b border-line">
              <Link
                to={scheduleUrl(day.date)}
                aria-label={formatDay(day.date)}
                aria-current={day.date === today() ? 'date' : undefined}
                className="flex h-full items-center justify-center font-medium -outline-offset-2 hover:underline aria-[current=date]:bg-brand aria-[current=date]:text-white"
              >
                {formatShortDay(day.date)}
              </Link>
            </h2>
            <div className="flex flex-1">
              {chairs.map((chair) => (
                <ChairColumn
                  key={chair.id}
                  isWeek
                  date={day.date}
                  chair={chair}
                  openingProfiles={openingProfiles}
                  appointments={day.appointments.filter(
                    (item) => item.chair.id === chair.id,
                  )}
                  blocks={blocks.filter((block) => touchesDay(block, day.date))}
                  practitioners={practitioners}
                  visible={visible}
                />
              ))}
            </div>
          </div>
        ))}
      </ScheduleGrid>
    </div>
  )
}
