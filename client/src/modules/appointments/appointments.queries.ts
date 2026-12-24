import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  appointmentSchema,
  today,
  type DraftAppointment,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const appointmentsSchema = appointmentSchema.array()

export const useDayAppointments = (date: string) =>
  useQuery({
    queryKey: ['appointments', { from: date, to: date }],
    queryFn: () =>
      request(
        `/appointments?${new URLSearchParams({ from: date, to: date })}`,
        appointmentsSchema,
      ),
  })

// The appointments that are still going to happen, from now on.
export const useUpcomingAppointments = () =>
  useQuery({
    queryKey: ['appointments', 'upcoming'],
    queryFn: async () => {
      const appointments = await request(
        `/appointments?${new URLSearchParams({ from: today() })}`,
        appointmentsSchema,
      )
      const now = Date.now()
      return appointments.filter(
        ({ status, startsAt }) =>
          status === 'SCHEDULED' && Date.parse(startsAt) > now,
      )
    },
  })

export const useCreateAppointment = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft: DraftAppointment) =>
      request('/appointments', appointmentSchema, {
        method: 'POST',
        body: draft,
      }),
    // Also after an error: when the time is taken, somebody else booked it and
    // the schedule on this screen is out of date.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ['appointments'] }),
  })
}
