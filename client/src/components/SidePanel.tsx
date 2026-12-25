import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { secondaryButton } from './button-styles'

type SidePanelProps = {
  title: string
  onClose: () => void
  children: ReactNode
}

// A modal panel at the side of the page.
export function SidePanel({ title, onClose, children }: SidePanelProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)

  // A modal dialog keeps the focus inside, closes with Escape and gives the
  // focus back to what opened it. It has to close before React removes it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      // The event arrives later: by then the panel can be open again, because
      // React runs effects twice in development, or gone.
      onClose={({ currentTarget }) => {
        if (currentTarget.isConnected && !currentTarget.open) onClose()
      }}
      // The content covers the dialog, so a click on it is on the backdrop.
      onClick={({ target, currentTarget }) => {
        if (target === currentTarget) currentTarget.close()
      }}
      className="ml-auto h-dvh max-h-none w-full max-w-md bg-surface text-ink shadow-xl backdrop:bg-ink/30"
    >
      <div className="min-h-full space-y-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <h2
            id={titleId}
            className="min-w-0 text-xl font-semibold wrap-anywhere"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className={secondaryButton}
          >
            Cerrar
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
