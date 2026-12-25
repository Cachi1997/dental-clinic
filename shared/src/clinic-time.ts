// The clinic works on Argentine time, also when the code runs in a server or a
// browser set to another time zone. Argentina is UTC-3 all year.
export const CLINIC_TIME_ZONE = 'America/Argentina/Buenos_Aires'
const CLINIC_OFFSET = '-03:00'

const DAY_IN_MS = 24 * 60 * 60 * 1000

// Today as 'YYYY-MM-DD'. The Swedish locale writes dates in that format.
export const today = () => clinicDate(new Date().toISOString())

// '2026-12-22' and '10:30' at the clinic, as a moment with its time zone.
export const clinicMoment = (date: string, time: string) =>
  new Date(`${date}T${time}:00${CLINIC_OFFSET}`)

// The day ('2026-12-22') and the time ('10:30') of a moment at the clinic.
export const clinicDate = (moment: string) =>
  new Date(moment).toLocaleDateString('sv-SE', { timeZone: CLINIC_TIME_ZONE })

export const clinicTime = (moment: string) =>
  new Date(moment).toLocaleTimeString('sv-SE', {
    timeZone: CLINIC_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  })

// Moves a 'YYYY-MM-DD' day forward, or back with a negative number.
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY_IN_MS).toISOString().slice(0, 10)

// ISO 8601: Monday is 1 and Sunday is 7. getUTCDay counts from Sunday, which
// is 0.
export const weekdayOf = (date: string) => new Date(date).getUTCDay() || 7

// The seven days of the week of a 'YYYY-MM-DD' day, from Monday.
export const weekOf = (date: string) => {
  const monday = addDays(date, 1 - weekdayOf(date))
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
}

// The moments when a 'YYYY-MM-DD' day starts and ends at the clinic. The end is
// the start of the next day.
export const dayStart = (date: string) => clinicMoment(date, '00:00')

export const dayEnd = (date: string) =>
  new Date(dayStart(date).getTime() + DAY_IN_MS)

// The first and the last day of a 'YYYY-MM' month.
export const monthRange = (month: string) => {
  const from = `${month}-01`
  return { from, to: addDays(`${addMonths(month, 1)}-01`, -1) }
}

// Moves a 'YYYY-MM' month forward, or back with a negative number.
export const addMonths = (month: string, months: number) => {
  const date = new Date(`${month}-01`)
  date.setUTCMonth(date.getUTCMonth() + months)
  return date.toISOString().slice(0, 7)
}
