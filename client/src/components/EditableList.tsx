import type { ReactNode } from 'react'
import { secondaryButton } from './button-styles'

// Which form is open: a new item, the item with this id, or none. Only one is
// open at a time.
export type Editing = 'new' | number | null

type EditableListProps<T> = {
  items: T[]
  editing: Editing
  // Without an item, the form is for a new one.
  renderForm: (item?: T) => ReactNode
  renderRow: (item: T) => ReactNode
  emptyText: string
}

// A list whose items are edited in place. The new item's form goes on top.
export function EditableList<T extends { id: number }>({
  items,
  editing,
  renderForm,
  renderRow,
  emptyText,
}: EditableListProps<T>) {
  return (
    <>
      {editing === 'new' && (
        <div className="mb-4 rounded-lg border border-line bg-surface p-4">
          {renderForm()}
        </div>
      )}

      {items.length > 0 ? (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {items.map((item) => (
            <li key={item.id} className="p-4">
              {editing === item.id ? renderForm(item) : renderRow(item)}
            </li>
          ))}
        </ul>
      ) : (
        editing !== 'new' && <p className="text-muted">{emptyText}</p>
      )}
    </>
  )
}

type EditableRowProps = {
  title: string
  isInactive?: boolean
  // To agree with the noun: 'Inactivo' or 'Inactiva'.
  inactiveLabel?: string
  // Says what the button edits, because every row has the same one.
  editLabel: string
  onEdit: () => void
  children?: ReactNode
}

export function EditableRow({
  title,
  isInactive = false,
  inactiveLabel = 'Inactivo',
  editLabel,
  onEdit,
  children,
}: EditableRowProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0 wrap-anywhere">
        <p className="font-medium">
          {title}
          {isInactive && (
            <span className="ml-2 rounded-sm bg-canvas px-2 py-0.5 text-sm font-normal text-muted">
              {inactiveLabel}
            </span>
          )}
        </p>
        {children && <div className="text-muted">{children}</div>}
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={editLabel}
        className={secondaryButton}
      >
        Editar
      </button>
    </div>
  )
}
