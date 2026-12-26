import { primaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { useDownloadExport } from './exports.queries'

export function ExportPage() {
  const { mutate: download, error, isPending, isSuccess } = useDownloadExport()

  return (
    <>
      <PageHeader
        title="Exportar a Excel"
        back={{ to: '/informes', label: 'Informes' }}
      />
      <div className="max-w-2xl space-y-5">
        <p>Descarga un archivo de Excel con una hoja para cada cosa:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Pacientes, con sus datos de contacto y su obra social.</li>
          <li>Turnos, también los cancelados y las ausencias.</li>
          <li>Presupuestos, con una fila por prestación.</li>
          <li>Pagos de pacientes, también los anulados.</li>
        </ul>
        <p className="text-muted">
          No incluye la historia clínica, el odontograma, los archivos ni los
          pagos de las obras sociales. Tampoco reemplaza a una copia de
          seguridad.
        </p>
        <p className="rounded-md bg-warning-soft px-4 py-3 text-warning">
          El archivo tiene datos personales y de salud, y cualquiera que lo
          tenga puede abrirlo. Guardalo en un lugar seguro y borralo cuando no
          lo necesites.
        </p>
        <p className="text-muted">
          En el historial de cambios queda quién lo descargó y cuándo.
        </p>
        <button
          type="button"
          disabled={isPending}
          onClick={() => download()}
          className={primaryButton}
        >
          {isPending ? 'Preparando el archivo…' : 'Descargar'}
        </button>
        {error && (
          <p role="alert" className="text-danger">
            {error.message}
          </p>
        )}
        <p role="status">
          {isSuccess && 'Listo. Está en la carpeta de descargas.'}
        </p>
      </div>
    </>
  )
}
