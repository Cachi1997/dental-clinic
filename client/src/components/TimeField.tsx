import type { ComponentProps } from 'react'
import {
  APPOINTMENT_STEP_MINUTES,
  formatMinutes,
  toMinutes,
} from '@dental-clinic/shared'
import { SelectField } from './fields'

const FIRST = toMinutes('06:00')
const LAST = toMinutes('23:45')

const times = Array.from(
  { length: (LAST - FIRST) / APPOINTMENT_STEP_MINUTES + 1 },
  (_, index) => formatMinutes(FIRST + index * APPOINTMENT_STEP_MINUTES),
)

// A list instead of <input type="time">: the picker of the browser starts at the
// current time and offers minutes that are not one of the steps. index.css shows
// it as a grid with an hour in each row.
export function TimeField(
  props: Omit<ComponentProps<typeof SelectField>, 'children'>,
) {
  return (
    <SelectField {...props} data-picker="time">
      <option value="">Elegí la hora</option>
      {times.map((time) => (
        <option key={time} value={time}>
          {time}
        </option>
      ))}
    </SelectField>
  )
}
