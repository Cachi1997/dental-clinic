import { useState } from 'react'
import { primaryButton } from '../../components/button-styles'
import {
  EditableList,
  EditableRow,
  type Editing,
} from '../../components/EditableList'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { ChairForm } from './ChairForm'
import { useChairs } from './chairs.queries'

export function ChairsPage() {
  const [editing, setEditing] = useState<Editing>(null)
  const { data, error, isFetching, refetch } = useChairs()

  return (
    <>
      <PageHeader
        title="Sillones"
        actions={
          data &&
          editing !== 'new' && (
            <button
              type="button"
              onClick={() => setEditing('new')}
              className={primaryButton}
            >
              Nuevo sillón
            </button>
          )
        }
      />
      {data ? (
        <EditableList
          items={data}
          editing={editing}
          emptyText="Todavía no hay sillones cargados."
          renderForm={(chair) => (
            <ChairForm chair={chair} onClose={() => setEditing(null)} />
          )}
          renderRow={(chair) => (
            <EditableRow
              title={`Sillón ${chair.number}`}
              editLabel={`Editar el sillón ${chair.number}`}
              onEdit={() => setEditing(chair.id)}
            >
              {[chair.location, chair.description].filter(Boolean).join(' · ')}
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
        <Loading>Cargando sillones…</Loading>
      )}
    </>
  )
}
