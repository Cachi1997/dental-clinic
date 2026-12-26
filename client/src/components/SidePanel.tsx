import { useId, type ReactNode } from 'react'
import { secondaryButton } from './button-styles'
import { Modal } from './Modal'

type SidePanelProps = {
  title: string
  onClose: () => void
  children: ReactNode
}

// A modal panel at the side of the page.
export function SidePanel({ title, onClose, children }: SidePanelProps) {
  const titleId = useId()

  return (
    <Modal
      labelledBy={titleId}
      onClose={onClose}
      className="ml-auto h-dvh max-h-none w-full max-w-md bg-surface text-ink shadow-xl backdrop:bg-ink/30"
    >
      <div className="min-h-full space-y-5 p-5 sm:p-6">
        <div className="-mx-5 -mt-5 flex items-center justify-between gap-4 bg-brand-soft px-5 py-4 sm:-mx-6 sm:-mt-6 sm:px-6">
          <h2
            id={titleId}
            className="min-w-0 text-xl font-semibold wrap-anywhere"
          >
            {title}
          </h2>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cerrar
          </button>
        </div>
        {children}
      </div>
    </Modal>
  )
}
