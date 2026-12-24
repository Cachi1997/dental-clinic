import {
  clinicDate,
  type Appointment,
  type OpeningProfile,
} from '@dental-clinic/shared'
import { toMinuteRange } from '../appointments/day-layout'
import { closedNotices } from './closed-notices'

// The appointments that the hours of the clinic leave out, or the ones of a
// practitioner that the hours of both do, with the reasons.
export const findOutsideHours = (
  profiles: OpeningProfile[],
  appointments: Appointment[],
  practitionerId: number | null,
) =>
  appointments
    .filter(
      ({ practitioner }) =>
        practitionerId === null || practitioner.id === practitionerId,
    )
    .map((appointment) => {
      const date = clinicDate(appointment.startsAt)
      const reasons = closedNotices(profiles, {
        date,
        range: toMinuteRange(appointment),
        practitioner:
          practitionerId === null ? undefined : appointment.practitioner,
      })
      return { appointment, date, reasons }
    })
    .filter(({ reasons }) => reasons.length > 0)
