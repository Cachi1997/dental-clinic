import type { DocumentType, Patient } from '@dental-clinic/shared'

export const documentLabels: Record<DocumentType, string> = {
  DNI: 'DNI',
  PASSPORT: 'Pasaporte',
  LIBRETA: 'Libreta',
}

// The API stores a DNI as digits only: 30123456 is shown as 30.123.456.
export const formatDocument = ({
  documentType,
  documentNumber,
}: Pick<Patient, 'documentType' | 'documentNumber'>) => {
  const number =
    documentType === 'DNI'
      ? documentNumber.replace(/\B(?=(\d{3})+$)/g, '.')
      : documentNumber
  return `${documentLabels[documentType]} ${number}`
}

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
