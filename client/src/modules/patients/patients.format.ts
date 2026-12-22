import type { DocumentType, Patient } from '@dental-clinic/shared'

const documentLabels: Record<DocumentType, string> = {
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

export const formatPlan = ({
  insurancePlan,
}: Pick<Patient, 'insurancePlan'>) =>
  insurancePlan
    ? `${insurancePlan.insurer.name} ${insurancePlan.code}`
    : 'Particular'
