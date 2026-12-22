import type { DocumentType } from '@dental-clinic/shared'

export const documentLabels: Record<DocumentType, string> = {
  DNI: 'DNI',
  PASSPORT: 'Pasaporte',
  LIBRETA: 'Libreta',
}

type IdentityDocument = { documentType: DocumentType; documentNumber: string }

// The API stores a DNI as digits only: 30123456 is shown as 30.123.456.
export const formatDocument = ({
  documentType,
  documentNumber,
}: IdentityDocument) => {
  const number =
    documentType === 'DNI'
      ? documentNumber.replace(/\B(?=(\d{3})+$)/g, '.')
      : documentNumber
  return `${documentLabels[documentType]} ${number}`
}
