import { useState } from 'react'
import { Link } from 'react-router'
import {
  isBlockedBy,
  type Appointment,
  type ScheduleBlock,
} from '@dental-clinic/shared'
import { primaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { AffectedAppointments } from '../appointments/AffectedAppointments'
import { useUpcomingAppointments } from '../appointments/appointments.queries'
import { formatOwner, formatWhen } from './schedule-blocks.format'
import {
  useCurrentBlocks,
  useDeleteScheduleBlock,
} from './schedule-blocks.queries'

const action =
  'cursor-pointer rounded-sm py-1 text-sm font-medium text-brand hover:underline disabled:cursor-default disabled:opacity-60'

export function ScheduleBlocksPage() {
  const blocks = useCurrentBlocks()
  const appointments = useUpcomingAppointments()
  const failed = [blocks, appointments].find(({ error }) => error)

  return (
    <>
      <PageHeader
        title="Bloqueos"
        actions={
          <Link to="nuevo" className={primaryButton}>
            Nuevo bloqueo
          </Link>
        }
      />
      <p className="mb-5 max-w-2xl text-muted">
        Días u horas en los que no se dan turnos, como vacaciones, feriados o
        cursos. Los que ya terminaron no aparecen.
      </p>
      {blocks.data && appointments.data ? (
        blocks.data.length > 0 ? (
          <ul className="space-y-4">
            {blocks.data.map((block) => (
              <BlockItem
                key={block.id}
                block={block}
                affected={appointments.data.filter((item) =>
                  isBlockedBy(block, item),
                )}
              />
            ))}
          </ul>
        ) : (
          <p>No hay bloqueos cargados.</p>
        )
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando bloqueos…</Loading>
      )}
    </>
  )
}

type BlockItemProps = {
  block: ScheduleBlock
  // The appointments that were already given at that time.
  affected: Appointment[]
}

function BlockItem({ block, affected }: BlockItemProps) {
  const [isConfirming, setIsConfirming] = useState(false)
  const {
    mutate: deleteBlock,
    error,
    isPending,
  } = useDeleteScheduleBlock(block.id)
  const name = `${formatOwner(block)}, ${formatWhen(block)}`

  return (
    <li>
      <div
        className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border border-line bg-surface px-4 py-3 ${
          affected.length > 0 ? 'rounded-t-lg border-b-0' : 'rounded-lg'
        }`}
      >
        <div className="min-w-0">
          <p className="font-medium wrap-anywhere">
            {formatWhen(block)}
            {block.reason && ` · ${block.reason}`}
          </p>
          <p className="text-sm text-muted">{formatOwner(block)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5">
          {isConfirming ? (
            <>
              <span className="text-sm">¿Quitar este bloqueo?</span>
              <button
                type="button"
                disabled={isPending}
                onClick={() => deleteBlock()}
                className={action}
              >
                Sí, quitar
              </button>
              <button
                type="button"
                // The button that had the focus is gone.
                autoFocus
                disabled={isPending}
                onClick={() => setIsConfirming(false)}
                className={action}
              >
                No
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setIsConfirming(true)}
                className={action}
              >
                Quitar<span className="sr-only"> el bloqueo: {name}</span>
              </button>
              <Link to={String(block.id)} className={action}>
                Editar<span className="sr-only"> el bloqueo: {name}</span>
              </Link>
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="w-full text-danger">
            {error.message}
          </p>
        )}
      </div>
      <AffectedAppointmentsOf block={block} affected={affected} />
    </li>
  )
}

function AffectedAppointmentsOf({ block, affected }: BlockItemProps) {
  return (
    <div className="*:first:rounded-t-none">
      <AffectedAppointments
        title={
          affected.length === 1
            ? 'Ya había 1 turno en ese horario. Sigue en la agenda.'
            : `Ya había ${affected.length} turnos en ese horario. Siguen en la agenda.`
        }
        items={affected.map((appointment) => ({ appointment }))}
        showsPractitioner={block.practitioner === null}
      />
    </div>
  )
}
