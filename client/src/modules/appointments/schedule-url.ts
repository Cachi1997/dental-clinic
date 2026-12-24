// The schedule keeps in its URL the day and the appointment that is open:
// /agenda?fecha=2026-12-22&turno=5
export const DAY_PARAM = 'fecha'
export const APPOINTMENT_PARAM = 'turno'

export const scheduleUrl = (date: string, appointmentId?: number) => {
  const params = new URLSearchParams({ [DAY_PARAM]: date })
  if (appointmentId !== undefined) {
    params.set(APPOINTMENT_PARAM, String(appointmentId))
  }
  return `/agenda?${params}`
}
