import { useLayoutEffect, useRef, type ReactNode } from 'react'

type ModalProps = {
  // The id of its title.
  labelledBy: string
  onClose: () => void
  className: string
  children: ReactNode
}

// It is open for as long as it is rendered. The content has to cover it: a click
// on the dialog itself is on what is behind.
export function Modal({
  labelledBy,
  onClose,
  className,
  children,
}: ModalProps) {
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
      aria-labelledby={labelledBy}
      // The event arrives later: by then the dialog can be open again, because
      // React runs effects twice in development, or gone.
      onClose={({ currentTarget }) => {
        if (currentTarget.isConnected && !currentTarget.open) onClose()
      }}
      onClick={({ target, currentTarget }) => {
        if (target === currentTarget) onClose()
      }}
      className={className}
    >
      {children}
    </dialog>
  )
}
