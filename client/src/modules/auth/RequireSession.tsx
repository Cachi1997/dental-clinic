import type { ReactNode } from 'react'
import type { User } from '@dental-clinic/shared'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useSession } from './auth.queries'
import { LoginPage } from './LoginPage'
import { SetupPage } from './SetupPage'

// Shows the login in the place of the page. The address does not change, so
// after logging in the page that was asked for appears.
export function RequireSession({
  children,
}: {
  children: (user: User) => ReactNode
}) {
  const { data, error, isFetching, refetch } = useSession()

  if (!data) {
    return (
      <div className="p-6">
        {error ? (
          <QueryError
            error={error}
            isRetrying={isFetching}
            onRetry={() => void refetch()}
          />
        ) : (
          <Loading>Cargando…</Loading>
        )}
      </div>
    )
  }
  if (data.needsSetup) return <SetupPage />
  return data.user ? children(data.user) : <LoginPage />
}
