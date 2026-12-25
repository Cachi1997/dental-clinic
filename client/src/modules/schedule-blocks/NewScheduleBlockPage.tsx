import { useNavigate } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { emptyBlock } from './block-form'
import { useCreateScheduleBlocks } from './schedule-blocks.queries'
import { ScheduleBlockForm } from './ScheduleBlockForm'

const LIST = '/bloqueos'

export function NewScheduleBlockPage() {
  const navigate = useNavigate()
  const practitioners = usePractitioners()
  const { mutateAsync: createBlocks } = useCreateScheduleBlocks()

  return (
    <>
      <PageHeader
        title="Nuevo bloqueo"
        back={{ to: LIST, label: 'Bloqueos' }}
      />
      {practitioners.data ? (
        <ScheduleBlockForm
          practitioners={practitioners.data.filter((item) => item.isActive)}
          defaultValues={emptyBlock}
          canRepeat
          cancelTo={LIST}
          onSave={async (draft) => {
            await createBlocks(draft)
            // The list shows the appointments that the block affects.
            await navigate(LIST, { replace: true })
          }}
        />
      ) : practitioners.error ? (
        <QueryError
          error={practitioners.error}
          isRetrying={practitioners.isFetching}
          onRetry={() => void practitioners.refetch()}
        />
      ) : (
        <Loading>Cargando…</Loading>
      )}
    </>
  )
}
