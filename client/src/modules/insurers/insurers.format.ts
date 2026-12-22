import type { Insurer } from '@dental-clinic/shared'
import { formatDate } from '../../lib/format-date'

export const formatAgreement = ({
  hasAgreement,
  agreementSince,
}: Pick<Insurer, 'hasAgreement' | 'agreementSince'>) => {
  if (!hasAgreement) return 'Sin convenio'
  return agreementSince
    ? `Con convenio desde el ${formatDate(agreementSince)}`
    : 'Con convenio'
}
