import { Link } from 'react-router'
import type { AuditTable } from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { useSession } from '../auth/auth.queries'

type AuditLinkProps = { table: AuditTable; recordId: number }

// To the changes of a record. Receptionists cannot see them.
export function AuditLink({ table, recordId }: AuditLinkProps) {
  const { data: session } = useSession()
  if (session?.user?.role !== 'PRACTITIONER') return null

  return (
    <Link
      to={`/cambios?${new URLSearchParams({ tabla: table, registro: String(recordId) })}`}
      className={secondaryButton}
    >
      Ver cambios
    </Link>
  )
}
