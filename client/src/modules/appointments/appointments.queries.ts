import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  appointmentSchema,
  today,
  type AppointmentStatus,
  type DraftAppointment,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const appointmentsSchema = appointmentSchema.array()

// The ones that start between two days, both included.
export const useAppointments = (from: string, to: string) =>
  useQuery({
    queryKey: ['appointments', { from, to }],
    queryFn: () =>
      request(
        `/appointments?${new URLSearchParams({ from, to })}`,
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

export const useAppointment = (id: number) =>
  useQuery({
    queryKey: ['appointments', id],
    queryFn: () => request(`/appointments/${id}`, appointmentSchema),
  })

// Also after an error: when the time is taken, somebody else booked it and the
// schedule on this screen is out of date.
const useInvalidateAppointments = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['appointments'] })
}

export const useUpdateAppointment = (id: number) =>
  useMutation({
    mutationFn: (draft: DraftAppointment) =>
      request(`/appointments/${id}`, appointmentSchema, {
        method: 'PUT',
        body: draft,
      }),
    onSettled: useInvalidateAppointments(),
  })

export const useUpdateAppointmentStatus = (id: number) =>
  useMutation({
    mutationFn: (status: AppointmentStatus) =>
      request(`/appointments/${id}/status`, appointmentSchema, {
        method: 'PUT',
        body: { status },
      }),
    onSettled: useInvalidateAppointments(),
  })

export const useCreateAppointment = () =>
  useMutation({
    mutationFn: (draft: DraftAppointment) =>
      request('/appointments', appointmentSchema, {
        method: 'POST',
        body: draft,
      }),
    onSettled: useInvalidateAppointments(),
  })
