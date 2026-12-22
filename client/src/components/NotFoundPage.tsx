import { Link } from 'react-router'
import { PageHeader } from './PageHeader'

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Página no encontrada" />
      <p className="mb-4 text-muted">La dirección no existe o cambió.</p>
      <Link to="/pacientes" className="font-medium text-brand underline">
        Ir a Pacientes
      </Link>
    </>
  )
}
