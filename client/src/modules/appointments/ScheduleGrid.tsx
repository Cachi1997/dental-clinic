import type { ReactNode } from 'react'
import { formatMinutes } from '@dental-clinic/shared'
import type { MinuteRange } from '../opening-profiles/open-ranges'
import { gapsBetween, place, slotsIn, totalHeight } from './day-layout'

type ScheduleGridProps = {
  // The parts of the day to show.
  visible: MinuteRange[]
  // The height of 15 minutes, in pixels.
  step: number
  // The height of what the columns have above the hours, in rem.
  header: number
  // How often there is a time at the side, in minutes.
  timesEvery: number
  // The columns.
  children: ReactNode
}

// The hours at the side, and the strips where the clinic is closed.
export function ScheduleGrid({
  visible,
  step,
  header,
  timesEvery,
  children,
}: ScheduleGridProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <div className="relative flex min-w-fit">
        {/* The hours stay in sight when the columns do not fit the screen. */}
        <div
          aria-hidden="true"
          className="sticky left-0 z-10 w-12 shrink-0 bg-surface"
        >
          <div
            className="border-b border-line"
            style={{ height: `${header}rem` }}
          />
          <div
            className="relative"
            style={{ height: totalHeight(visible, step) }}
          >
            {slotsIn(visible)
              .filter((slot) => slot % timesEvery === 0)
              .map((slot) => (
                <span
                  key={slot}
                  className={`absolute right-2 pt-0.5 text-xs tabular-nums ${
                    slot % 60 === 0 ? 'font-semibold' : 'text-muted'
                  }`}
                  style={{
                    top: place({ start: slot, end: slot }, visible, step).top,
                  }}
                >
                  {formatMinutes(slot)}
                </span>
              ))}
          </div>
        </div>
        {children}
        {gapsBetween(visible).map((gap) => {
          const { top, height } = place(gap, visible, step)
          return (
            <p
              key={gap.start}
              className="absolute inset-x-0 z-10 flex items-center justify-center border-y border-line bg-canvas text-sm text-muted"
              style={{ top: `calc(${header}rem + ${top}px)`, height }}
            >
              Cerrado de {formatMinutes(gap.start)} a {formatMinutes(gap.end)}
            </p>
          )
        })}
      </div>
    </div>
  )
}
