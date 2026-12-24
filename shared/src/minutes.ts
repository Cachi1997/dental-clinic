// Times of the day as minutes since midnight, so they can be compared and
// subtracted.

// The schedule is divided into steps of 15 minutes. Appointments start on one of
// them and take one or more.
export const APPOINTMENT_STEP_MINUTES = 15

// '09:30' as 570.
export const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// 570 as '09:30'.
export const formatMinutes = (minutes: number) => {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}
