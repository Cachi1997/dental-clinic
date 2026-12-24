// The schedule keeps in its URL the day, the view and the appointment that is
// open: /agenda?fecha=2026-12-22&vista=semana&turno=5
export const DAY_PARAM = 'fecha'
export const APPOINTMENT_PARAM = 'turno'
const VIEW_PARAM = 'vista'
const WEEK = 'semana'

// Without a view, the schedule shows one day.
export const isWeekView = (params: URLSearchParams) =>
  params.get(VIEW_PARAM) === WEEK

type ScheduleView = { isWeek?: boolean; appointmentId?: number }

export const scheduleParams = (
  date: string,
  { isWeek = false, appointmentId }: ScheduleView = {},
) =>
  new URLSearchParams({
    [DAY_PARAM]: date,
    ...(isWeek && { [VIEW_PARAM]: WEEK }),
    ...(appointmentId !== undefined && {
      [APPOINTMENT_PARAM]: String(appointmentId),
    }),
  })

export const scheduleUrl = (date: string, view?: ScheduleView) =>
  `/agenda?${scheduleParams(date, view)}`

// The pages that open from the schedule go back to the same view.
export const newAppointmentUrl = (
  date: string,
  isWeek: boolean,
  slot: { hora?: string; sillon?: string } = {},
) => {
  const params = scheduleParams(date, { isWeek })
  Object.entries(slot).forEach(([name, value]) => params.set(name, value))
  return `/agenda/nuevo?${params}`
}

export const editAppointmentUrl = (id: number, isWeek: boolean) =>
  `/agenda/${id}/editar${isWeek ? `?${VIEW_PARAM}=${WEEK}` : ''}`
