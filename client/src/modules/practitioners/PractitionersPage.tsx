import { useState } from 'react'
import { primaryButton } from '../../components/button-styles'
import {
  EditableList,
  EditableRow,
  type Editing,
} from '../../components/EditableList'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatDocument } from '../../lib/format-document'
import { PractitionerForm } from './PractitionerForm'
import { usePractitioners } from './practitioners.queries'

export function PractitionersPage() {
  const [editing, setEditing] = useState<Editing>(null)
  const { data, error, isFetching, refetch } = usePractitioners()

  return (
    <>
      <PageHeader
        title="Profesionales"
        actions={
          data &&
          editing !== 'new' && (
            <button
              type="button"
              onClick={() => setEditing('new')}
              className={primaryButton}
            >
              Nuevo profesional
            </button>
          )
        }
      />
      {data ? (
        <EditableList
          items={data}
          editing={editing}
          emptyText="Todavía no hay profesionales cargados."
          renderForm={(practitioner) => (
            <PractitionerForm
              practitioner={practitioner}
              onClose={() => setEditing(null)}
            />
          )}
          renderRow={(practitioner) => {
            const name = `${practitioner.lastName}, ${practitioner.firstName}`
            return (
              <EditableRow
                title={name}
                isInactive={!practitioner.isActive}
                editLabel={`Editar a ${name}`}
                onEdit={() => setEditing(practitioner.id)}
              >
                {formatDocument(practitioner)}
                {practitioner.licenseNumber &&
                  `, matrícula ${practitioner.licenseNumber}`}
              </EditableRow>
            )
          }}
        />
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando profesionales…</Loading>
      )}
    </>
  )
}
