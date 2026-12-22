import { PageHeader } from './PageHeader'

// Shown when a page throws while rendering. React Router logs the error.
export function ErrorPage() {
  return (
    <div className="p-4">
      <PageHeader title="Algo salió mal" />
      <p className="mb-4 text-muted">
        No se pudo mostrar esta página. Volvé a cargarla.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="cursor-pointer rounded-md bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark"
      >
        Volver a cargar
      </button>
    </div>
  )
}
