import {
  clinicDate,
  type Appointment,
  type OpeningProfile,
} from '@dental-clinic/shared'
import { toMinuteRange } from '../appointments/day-layout'
import { closedNotices } from './closed-notices'

// Why an appointment is outside the hours of the clinic, or of its practitioner.
export const outsideHoursReasons = (
  profiles: OpeningProfile[],
  appointment: Appointment,
  { onlyClinic = false } = {},
) =>
  closedNotices(profiles, {
    date: clinicDate(appointment.startsAt),
    range: toMinuteRange(appointment),
    practitioner: onlyClinic ? undefined : appointment.practitioner,
  })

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
    .map((appointment) => ({
      appointment,
      date: clinicDate(appointment.startsAt),
      reasons: outsideHoursReasons(profiles, appointment, {
        onlyClinic: practitionerId === null,
      }),
    }))
    .filter(({ reasons }) => reasons.length > 0)
