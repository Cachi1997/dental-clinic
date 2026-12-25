import { useId } from 'react'
import { toothSurfaces, type SurfaceCondition } from '@dental-clinic/shared'
import {
  surfacePositions,
  type SurfacePosition,
  type ToothState,
} from './odontogram'

// The tooth seen from above, in a box of 40 by 40.
const shapes: Record<SurfacePosition, string> = {
  top: '5,5 35,5 26,14 14,14',
  bottom: '14,26 26,26 35,35 5,35',
  left: '5,5 14,14 14,26 5,35',
  right: '35,5 35,35 26,26 26,14',
  center: '14,14 26,14 26,26 14,26',
}

const fills: Record<SurfaceCondition, string> = {
  HEALTHY: 'fill-brand-soft',
  CARIES: 'fill-danger',
  FILLED: 'fill-filled',
}

type ToothDrawingProps = {
  code: number
  // Without it, nobody has looked at the tooth yet.
  state?: ToothState
  className?: string
}

// Only for the eyes: what is next to it has to say the same with words.
export function ToothDrawing({ code, state, className }: ToothDrawingProps) {
  const stripesId = useId()
  const positions = surfacePositions(code)
  const condition = state?.condition ?? 'NATURAL'
  const isImplant = condition === 'IMPLANT' || condition === 'IMPLANT_CROWN'
  const hasCrown = condition === 'CROWN' || condition === 'IMPLANT_CROWN'

  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      {/* So that fillings and caries are not told apart only by the color. */}
      <pattern
        id={stripesId}
        width="4"
        height="4"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <path d="M0 0V4" strokeWidth="2" className="stroke-surface" />
      </pattern>

      {isImplant ? (
        <path
          d="M20 9V31M13 13H27M14 18H26M15 23H25M17 28H23"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="fill-none stroke-filled"
        />
      ) : (
        toothSurfaces.map((surface) => {
          const points = shapes[positions[surface]]
          const value = state?.surfaces[surface]
          const isUnknown = !value || condition === 'MISSING'
          return (
            <g key={surface}>
              <polygon
                points={points}
                strokeLinejoin="round"
                className={`stroke-muted ${isUnknown ? 'fill-surface' : fills[value]}`}
              />
              {value === 'FILLED' && (
                <polygon points={points} fill={`url(#${stripesId})`} />
              )}
            </g>
          )
        })
      )}
      {hasCrown && (
        <circle
          cx="20"
          cy="20"
          r="18"
          strokeWidth="2.5"
          className="fill-none stroke-filled"
        />
      )}
      {condition === 'MISSING' && (
        <path
          d="M4 4L36 36M36 4L4 36"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-ink"
        />
      )}
    </svg>
  )
}
