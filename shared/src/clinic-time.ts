// The clinic works on Argentine time, also when the code runs in a server or a
// browser set to another time zone. Argentina is UTC-3 all year.
export const CLINIC_TIME_ZONE = 'America/Argentina/Buenos_Aires'
const CLINIC_OFFSET = '-03:00'

const DAY_IN_MS = 24 * 60 * 60 * 1000

// Today as 'YYYY-MM-DD'. The Swedish locale writes dates in that format.
export const today = () =>
  new Date().toLocaleDateString('sv-SE', { timeZone: CLINIC_TIME_ZONE })

// The moments when a 'YYYY-MM-DD' day starts and ends at the clinic. The end is
// the start of the next day.
export const dayStart = (date: string) =>
  new Date(`${date}T00:00:00${CLINIC_OFFSET}`)

export const dayEnd = (date: string) =>
  new Date(dayStart(date).getTime() + DAY_IN_MS)
