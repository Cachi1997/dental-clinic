import { expect, it } from 'vitest'
import {
  clinicMoment,
  weekdays,
  type Appointment,
  type OpeningProfile,
} from '@dental-clinic/shared'
import { findOutsideHours } from './outside-hours'

const GALIANO = 1
const MEDINA = 2

// Open every day from 09:00 to the given time.
const profile = (
  practitionerId: number | null,
  end: string,
): OpeningProfile => ({
  id: practitionerId ?? 9,
  practitionerId,
  name: 'Habitual',
  isDefault: true,
  startsOn: null,
  endsOn: null,
  days: weekdays.map((weekday) => ({
    weekday,
    ranges: [{ start: '09:00', end }],
  })),
})

const appointment = (
  id: number,
  practitionerId: number,
  start: string,
  end: string,
): Appointment => ({
  id,
  startsAt: clinicMoment('2026-12-28', start).toISOString(),
  endsAt: clinicMoment('2026-12-28', end).toISOString(),
  status: 'SCHEDULED',
  patient: {
    id: 1,
    firstName: 'Ana',
    lastName: 'Pérez',
    phone: '+5491112345678',
  },
  practitioner: { id: practitionerId, firstName: 'Laura', lastName: 'Galiano' },
  chair: { id: 1, number: 1 },
})

const profiles = [profile(null, '20:00'), profile(GALIANO, '13:00')]
const appointments = [
  appointment(1, GALIANO, '10:00', '10:30'),
  appointment(2, GALIANO, '12:45', '13:15'),
  appointment(3, MEDINA, '15:00', '15:30'),
  appointment(4, MEDINA, '20:00', '20:30'),
]

it.each([
  ['the clinic', null, [4]],
  ['a practitioner with their own hours', GALIANO, [2]],
  ['a practitioner who follows the clinic', MEDINA, [4]],
])('finds the appointments outside the hours of %s', (_, owner, ids) => {
  const found = findOutsideHours(profiles, appointments, owner)

  expect(found.map((item) => item.appointment.id)).toEqual(ids)
})

it('gives the day and the reasons', () => {
  expect(findOutsideHours(profiles, appointments, GALIANO)).toEqual([
    {
      appointment: appointments[1],
      date: '2026-12-28',
      reasons: ['Galiano atiende ese día de 09:00 a 13:00.'],
    },
  ])
})
