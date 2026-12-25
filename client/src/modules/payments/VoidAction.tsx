import { useState } from 'react'

const action =
  'cursor-pointer rounded-sm py-1 text-sm font-medium text-brand hover:underline disabled:cursor-default disabled:opacity-60'

type VoidActionProps = {
  // Read aloud after 'Anular', to know which one it is.
  name: string
  isPending: boolean
  onConfirm: () => void
}

// The button to void a payment, which asks first.
export function VoidAction({ name, isPending, onConfirm }: VoidActionProps) {
  const [isConfirming, setIsConfirming] = useState(false)

  return (
    <div className="flex flex-wrap items-center gap-x-5">
      {isConfirming ? (
        <>
          <span className="text-sm">
            ¿Anular este pago? No se puede deshacer.
          </span>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className={action}
          >
            Sí, anular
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
        <button
          type="button"
          onClick={() => setIsConfirming(true)}
          className={action}
        >
          Anular<span className="sr-only"> el pago de {name}</span>
        </button>
      )}
    </div>
  )
}
