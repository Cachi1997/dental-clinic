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
