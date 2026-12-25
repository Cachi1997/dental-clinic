import { useNavigate, useParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { toFormValues } from './block-form'
import {
  useScheduleBlock,
  useUpdateScheduleBlock,
} from './schedule-blocks.queries'
import { ScheduleBlockForm } from './ScheduleBlockForm'

const LIST = '/bloqueos'

export function EditScheduleBlockPage() {
  const id = Number(useParams().blockId)
  const navigate = useNavigate()
  const practitioners = usePractitioners()
  const block = useScheduleBlock(id)
  const { mutateAsync: updateBlock } = useUpdateScheduleBlock(id)
  const { data } = block
  const failed = [block, practitioners].find(({ error }) => error)

  return (
    <>
      <PageHeader
        title="Editar bloqueo"
        back={{ to: LIST, label: 'Bloqueos' }}
      />
      {/* The form copies the data once, when it appears, so it waits for the
          current version instead of starting from a cached one. */}
      {data && block.isFetchedAfterMount && practitioners.data ? (
        <>
          {data.seriesId !== null && (
            <p className="mb-5 max-w-2xl text-muted">
              Es una semana de un bloqueo que se repite. Las demás no cambian.
            </p>
          )}
          <ScheduleBlockForm
            practitioners={practitioners.data.filter(
              (item) => item.isActive || item.id === data.practitioner?.id,
            )}
            defaultValues={toFormValues(data)}
            cancelTo={LIST}
            onSave={async (draft) => {
              await updateBlock(draft)
              // The list shows the appointments that the block affects.
              await navigate(LIST, { replace: true })
            }}
          />
        </>
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando…</Loading>
      )}
    </>
  )
}
