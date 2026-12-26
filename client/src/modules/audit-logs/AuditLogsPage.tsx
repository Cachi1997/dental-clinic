import { ArrowRight } from 'lucide-react'
import { useSearchParams } from 'react-router'
import {
  auditTableSchema,
  auditTables,
  type AuditLog,
  type AuditPage,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { SelectField } from '../../components/fields'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatMoment } from '../clinical-notes/clinical-notes.format'
import {
  actionLabels,
  formatChanges,
  formatRecord,
  tableLabels,
} from './audit-logs.format'
import { useAuditLogs } from './audit-logs.queries'

// Another option of the same list, next to the tables.
const EXPORTS = 'copias'

export function AuditLogsPage() {
  const [params, setParams] = useSearchParams()
  const onlyExports = params.get('tabla') === EXPORTS
  const table = auditTableSchema.safeParse(params.get('tabla')).data ?? null
  const recordId = table && params.get('registro')
  const {
    data,
    error,
    isFetching,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useAuditLogs({ table, recordId, onlyExports })
  const isEmpty = data?.pages.every(({ logs }) => logs.length === 0)

  return (
    <>
      <PageHeader title="Historial de cambios" />
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="w-full max-w-xs">
          <SelectField
            label="Mostrar"
            required
            value={onlyExports ? EXPORTS : (table ?? '')}
            onChange={({ target }) =>
              setParams(target.value ? { tabla: target.value } : {})
            }
          >
            <option value="">Todo</option>
            <option value={EXPORTS}>Copias de los datos</option>
            {auditTables.map((item) => (
              <option key={item} value={item}>
                {tableLabels[item]}
              </option>
            ))}
          </SelectField>
        </div>
        {table && recordId && (
          <button
            type="button"
            onClick={() => setParams({ tabla: table })}
            className={secondaryButton}
          >
            Solo el N.º {recordId}: ver todos
          </button>
        )}
      </div>
      {data ? (
        <>
          {isEmpty ? (
            <p className="text-muted">No hay cambios registrados.</p>
          ) : (
            <ol className="divide-y divide-line rounded-lg border border-line bg-surface">
              {data.pages.flatMap(({ logs, names }) =>
                logs.map((log) => (
                  <li key={log.id} className="p-4">
                    <Entry log={log} names={names} />
                  </li>
                )),
              )}
            </ol>
          )}
          {error && (
            <p role="alert" className="mt-4">
              {error.message}
            </p>
          )}
          {hasNextPage && (
            <button
              type="button"
              disabled={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
              className={`mt-4 ${secondaryButton}`}
            >
              Ver más
            </button>
          )}
        </>
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando el historial…</Loading>
      )}
    </>
  )
}

function Entry({ log, names }: { log: AuditLog; names: AuditPage['names'] }) {
  const { user, action, occurredAt } = log

  return (
    <article>
      <h2 className="font-semibold wrap-anywhere">
        {actionLabels[action]} · {formatRecord(log, names)}
      </h2>
      <p className="text-sm text-muted">
        {formatMoment(occurredAt)} ·{' '}
        {user ? `${user.firstName} ${user.lastName}` : 'Fuera de la aplicación'}
      </p>
      <dl className="mt-2 space-y-1 text-sm">
        {formatChanges(log, names).map(({ label, before, after }) => (
          <div key={label} className="flex flex-wrap gap-x-2">
            <dt className="text-muted">{label}:</dt>
            <dd className="min-w-0 wrap-anywhere">
              {action === 'UPDATE' && label !== 'Contraseña' ? (
                <>
                  <span className="sr-only">antes </span>
                  <del className="no-underline">{before ?? 'vacío'}</del>
                  <ArrowRight className="mx-1.5 inline size-3.5 text-muted" />
                  <span className="sr-only">, ahora </span>
                  <ins className="font-medium no-underline">
                    {after ?? 'vacío'}
                  </ins>
                </>
              ) : (
                (after ?? before)
              )}
            </dd>
          </div>
        ))}
      </dl>
    </article>
  )
}
