import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  isBlockedBy,
  type Appointment,
  type ScheduleBlock,
} from '@dental-clinic/shared'
import { primaryButton, textButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { AffectedAppointments } from '../appointments/AffectedAppointments'
import { useUpcomingAppointments } from '../appointments/appointments.queries'
import {
  formatOwner,
  formatSeries,
  formatWhen,
  groupBySeries,
} from './schedule-blocks.format'
import {
  useCurrentBlocks,
  useDeleteScheduleBlocks,
} from './schedule-blocks.queries'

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
            {groupBySeries(blocks.data).map((group) => {
              const affected = appointments.data.filter((item) =>
                group.some((block) => isBlockedBy(block, item)),
              )
              const [block] = group
              return block!.seriesId !== null && group.length > 1 ? (
                <SeriesItem
                  key={block!.seriesId}
                  seriesId={block!.seriesId}
                  blocks={group}
                  affected={affected}
                />
              ) : (
                <BlockItem key={block!.id} block={block!} affected={affected} />
              )
            })}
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
  return (
    <BlockCard
      block={block}
      when={formatWhen(block)}
      affected={affected}
      actions={<BlockActions block={block} />}
    />
  )
}

type SeriesItemProps = {
  seriesId: string
  // The weeks that are left, at least two.
  blocks: ScheduleBlock[]
  affected: Appointment[]
}

// The weeks are all the same: the one that changes leaves the series.
function SeriesItem({ seriesId, blocks, affected }: SeriesItemProps) {
  const remove = useDeleteScheduleBlocks({ seriesId })
  const when = formatSeries(blocks)

  return (
    <BlockCard
      block={blocks[0]!}
      when={when}
      affected={affected}
      actions={
        <RemoveAction
          label="Quitar todos"
          name={`los bloqueos: ${when}`}
          question={`¿Quitar los ${blocks.length} bloqueos?`}
          error={remove.error}
          isPending={remove.isPending}
          onConfirm={() => remove.mutate()}
        />
      }
    >
      <details className="w-full">
        <summary className="w-fit cursor-pointer py-1 text-brand pointer-coarse:py-3">
          Ver las {blocks.length} semanas
        </summary>
        <ul className="mt-1 divide-y divide-line">
          {blocks.map((block) => (
            <li
              key={block.id}
              className="flex flex-wrap items-center justify-between gap-x-6 py-1"
            >
              {formatWhen(block)}
              <div className="flex flex-wrap items-center gap-x-5">
                <BlockActions block={block} />
              </div>
            </li>
          ))}
        </ul>
      </details>
    </BlockCard>
  )
}

type BlockCardProps = {
  // For the owner and the reason.
  block: ScheduleBlock
  when: string
  affected: Appointment[]
  actions: ReactNode
  children?: ReactNode
}

function BlockCard({
  block,
  when,
  affected,
  actions,
  children,
}: BlockCardProps) {
  return (
    <li>
      <div
        className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border border-line bg-surface px-4 py-3 ${
          affected.length > 0 ? 'rounded-t-lg border-b-0' : 'rounded-lg'
        }`}
      >
        <div className="min-w-0">
          <p className="font-medium wrap-anywhere">
            {when}
            {block.reason && ` · ${block.reason}`}
          </p>
          <p className="text-sm text-muted">{formatOwner(block)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5">{actions}</div>
        {children}
      </div>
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
    </li>
  )
}

function BlockActions({ block }: { block: ScheduleBlock }) {
  const remove = useDeleteScheduleBlocks({ id: block.id })
  const name = `el bloqueo: ${formatOwner(block)}, ${formatWhen(block)}`

  return (
    <RemoveAction
      label="Quitar"
      name={name}
      question="¿Quitar este bloqueo?"
      error={remove.error}
      isPending={remove.isPending}
      onConfirm={() => remove.mutate()}
    >
      <Link to={String(block.id)} className={textButton}>
        Editar<span className="sr-only"> {name}</span>
      </Link>
    </RemoveAction>
  )
}

type RemoveActionProps = {
  label: string
  // What it removes, for screen readers.
  name: string
  question: string
  error: Error | null
  isPending: boolean
  onConfirm: () => void
  // The other actions, which hide while it asks.
  children?: ReactNode
}

function RemoveAction({
  label,
  name,
  question,
  error,
  isPending,
  onConfirm,
  children,
}: RemoveActionProps) {
  const [isConfirming, setIsConfirming] = useState(false)

  if (!isConfirming) {
    return (
      <>
        <button
          type="button"
          onClick={() => setIsConfirming(true)}
          className={textButton}
        >
          {label}
          <span className="sr-only"> {name}</span>
        </button>
        {children}
      </>
    )
  }

  return (
    <>
      <span className="text-sm">{question}</span>
      <button
        type="button"
        disabled={isPending}
        onClick={onConfirm}
        className={textButton}
      >
        Sí, quitar
      </button>
      <button
        type="button"
        // The button that had the focus is gone.
        autoFocus
        disabled={isPending}
        onClick={() => setIsConfirming(false)}
        className={textButton}
      >
        No
      </button>
      {error && (
        <p role="alert" className="w-full text-danger">
          {error.message}
        </p>
      )}
    </>
  )
}
