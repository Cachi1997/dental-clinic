import type { OverduePatient, Patient } from '@dental-clinic/shared'

// Shows +5491155556666 as "11 5555-6666" and the landline +541144445555 as
// "011 4444-5555", ways of writing them that the form also accepts. Other area
// codes are not separated, because they can have 3 or 4 digits.
export const formatPhone = (phone: string) => {
  const [, nine, national] = /^\+54(9?)(\d{10})$/.exec(phone) ?? []
  if (!national) return phone

  const number = national.replace(/^11(\d{4})(\d{4})$/, '11 $1-$2')
  return nine ? number : `0${number}`
}

// Compares the dates as text ('YYYY-MM-DD'), so time zones cannot move the
// birthday. Returns null for a date in the future.
export const formatAge = (birthDate: string, today: Date) => {
  const birthYear = Number(birthDate.slice(0, 4))
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  const hadBirthday = `${month}-${day}` >= birthDate.slice(5)

  const age = today.getFullYear() - birthYear - (hadBirthday ? 0 : 1)
  if (age < 0) return null
  return age === 1 ? '1 año' : `${age} años`
}

export const formatPlan = ({
  insurancePlan,
}: Pick<Patient, 'insurancePlan'>) =>
  insurancePlan
    ? `${insurancePlan.insurer.name} ${insurancePlan.code}`
    : 'Particular'

// 'hace 7 meses' or 'hace 2 años', in whole months.
export const formatTimeSince = (date: string, today: string) => {
  const [year, month, day] = date.split('-').map(Number) as Ymd
  const [thisYear, thisMonth, thisDay] = today.split('-').map(Number) as Ymd
  const months =
    (thisYear - year) * 12 + thisMonth - month - (thisDay < day ? 1 : 0)
  if (months < 24) return months === 1 ? 'hace 1 mes' : `hace ${months} meses`
  return `hace ${Math.floor(months / 12)} años`
}

type Ymd = [year: number, month: number, day: number]

// Opens WhatsApp with the message written, for the user to send it. Null for a
// landline, or a phone saved before the format rule.
export const reminderUrl = (
  { firstName, phone, guardian }: OverduePatient['patient'],
  clinicName: string,
) => {
  if (!/^\+(549\d{10}|(?!54)\d{8,15})$/.test(phone)) return null

  // The phone of a child is the one of who takes care of them.
  const message = guardian
    ? `Hola. Te escribimos de ${clinicName}. Hace un tiempo que ${firstName} no viene a control. ¿Querés que le reservemos un turno?`
    : `Hola, ${firstName}. Te escribimos de ${clinicName}. Hace un tiempo que no venís a control. ¿Querés que te reservemos un turno?`
  return `https://wa.me/${phone.slice(1)}?text=${encodeURIComponent(message)}`
}
