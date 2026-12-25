import { useState } from 'react'
import { textButton } from '../../components/button-styles'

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
            className={textButton}
          >
            Sí, anular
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
        </>
      ) : (
        <button
          type="button"
          onClick={() => setIsConfirming(true)}
          className={textButton}
        >
          Anular<span className="sr-only"> el pago de {name}</span>
        </button>
      )}
    </div>
  )
}
