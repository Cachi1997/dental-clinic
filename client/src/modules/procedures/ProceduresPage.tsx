import { useState } from 'react'
import { primaryButton } from '../../components/button-styles'
import {
  EditableList,
  EditableRow,
  type Editing,
} from '../../components/EditableList'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatPrice } from '../../lib/price'
import { formatDuration } from '../appointments/appointments.format'
import { ProcedureForm } from './ProcedureForm'
import { useProcedures } from './procedures.queries'

export function ProceduresPage() {
  const [editing, setEditing] = useState<Editing>(null)
  const { data, error, isFetching, refetch } = useProcedures()

  return (
    <>
      <PageHeader
        title="Prestaciones"
        actions={
          data &&
          editing !== 'new' && (
            <button
              type="button"
              onClick={() => setEditing('new')}
              className={primaryButton}
            >
              Nueva prestación
            </button>
          )
        }
      />
      {data ? (
        <EditableList
          items={data}
          editing={editing}
          emptyText="Todavía no hay prestaciones cargadas."
          renderForm={(procedure) => (
            <ProcedureForm
              procedure={procedure}
              onClose={() => setEditing(null)}
            />
          )}
          renderRow={(procedure) => (
            <EditableRow
              title={procedure.name}
              isInactive={!procedure.isActive}
              inactiveLabel="Inactiva"
              editLabel={`Editar ${procedure.name}`}
              onEdit={() => setEditing(procedure.id)}
            >
              <p>
                {formatPrice(procedure.price)} ·{' '}
                {formatDuration(procedure.durationMinutes)}
              </p>
              {procedure.description && (
                <p className="text-sm">{procedure.description}</p>
              )}
            </EditableRow>
          )}
        />
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando prestaciones…</Loading>
      )}
    </>
  )
}
