import type { ReactNode } from 'react'
import type { Patient } from '@dental-clinic/shared'
import { touchArea } from '../../components/button-styles'
import { formatDate } from '../../lib/format-date'
import { formatDocument } from '../../lib/format-document'
import { formatAge, formatPhone, formatPlan } from './patients.format'

const formatBirthDate = (birthDate: string) => {
  const age = formatAge(birthDate, new Date())
  return age ? `${formatDate(birthDate)} (${age})` : formatDate(birthDate)
}

export function PatientDetails({ patient }: { patient: Patient }) {
  const { birthDate, guardian, phone, email, address, memberNumber } = patient

  return (
    <dl className="grid gap-x-8 gap-y-5 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2 print:grid-cols-3">
      <Detail label="Documento">{formatDocument(patient)}</Detail>
      <Detail label="Fecha de nacimiento">
        {birthDate && formatBirthDate(birthDate)}
      </Detail>
      {guardian && <Detail label="Responsable">{guardian}</Detail>}
      <Detail label="Teléfono">
        <a
          href={`tel:${phone}`}
          className={`text-brand hover:underline print:text-ink ${touchArea}`}
        >
          {formatPhone(phone)}
        </a>
      </Detail>
      <Detail label="Email">
        {email && (
          <a
            href={`mailto:${email}`}
            className={`text-brand hover:underline print:text-ink ${touchArea}`}
          >
            {email}
          </a>
        )}
      </Detail>
      <Detail label="Dirección">{address}</Detail>
      <Detail label="Obra social">{formatPlan(patient)}</Detail>
      {memberNumber && (
        <Detail label="Número de afiliado">{memberNumber}</Detail>
      )}
    </dl>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="wrap-anywhere">
        {children || <span className="text-muted">Sin cargar</span>}
      </dd>
    </div>
  )
}
