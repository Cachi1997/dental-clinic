import { useState } from 'react'
import { primaryButton } from '../../components/button-styles'
import {
  EditableList,
  EditableRow,
  type Editing,
} from '../../components/EditableList'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useSession } from '../auth/auth.queries'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { ResetPasswordForm } from './ResetPasswordForm'
import { UserForm } from './UserForm'
import { roleLabels } from './users.format'
import { useUsers } from './users.queries'

export function UsersPage() {
  const [editing, setEditing] = useState<Editing>(null)
  const { data: session } = useSession()
  const users = useUsers()
  const practitioners = usePractitioners()
  const failed = [users, practitioners].find(({ error }) => error)

  return (
    <>
      <PageHeader
        title="Usuarios"
        actions={
          users.data &&
          editing !== 'new' && (
            <button
              type="button"
              onClick={() => setEditing('new')}
              className={primaryButton}
            >
              Nuevo usuario
            </button>
          )
        }
      />
      {users.data && practitioners.data ? (
        <EditableList
          items={users.data}
          editing={editing}
          emptyText="Todavía no hay usuarios."
          renderForm={(user) => (
            <>
              <UserForm
                user={user}
                practitioners={practitioners.data}
                onClose={() => setEditing(null)}
              />
              {/* Their own password is changed from the menu, which asks for the
                  current one. */}
              {user && user.id !== session?.user?.id && (
                <ResetPasswordForm user={user} />
              )}
            </>
          )}
          renderRow={(user) => {
            const name = `${user.lastName}, ${user.firstName}`
            return (
              <EditableRow
                title={name}
                isInactive={!user.isActive}
                editLabel={`Editar a ${name}`}
                onEdit={() => setEditing(user.id)}
              >
                {user.username} · {roleLabels[user.role]}
              </EditableRow>
            )
          }}
        />
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando usuarios…</Loading>
      )}
    </>
  )
}
