import type { ToothCondition } from '@dental-clinic/shared'
import {
  conditionLabels,
  healthySurfaces,
  surfaceConditionLabels,
  type ToothState,
} from './odontogram'
import { ToothDrawing } from './ToothDrawing'

const natural: ToothState = { condition: 'NATURAL', surfaces: healthySurfaces }

const withCondition = (condition: ToothCondition) => ({
  label: conditionLabels[condition],
  state: { ...natural, condition },
})

const examples: { label: string; state?: ToothState }[] = [
  { label: 'Sin revisar' },
  { label: 'Sana', state: natural },
  ...(['CARIES', 'FILLED'] as const).map((value) => ({
    label: surfaceConditionLabels[value],
    state: { ...natural, surfaces: { ...healthySurfaces, occlusal: value } },
  })),
  withCondition('CROWN'),
  withCondition('IMPLANT'),
  withCondition('IMPLANT_CROWN'),
  withCondition('MISSING'),
]

export function ChartLegend() {
  return (
    <ul
      aria-label="Referencias"
      className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted"
    >
      {examples.map(({ label, state }) => (
        <li key={label} className="flex items-center gap-1.5">
          <ToothDrawing code={16} state={state} className="size-6" />
          {label}
        </li>
      ))}
    </ul>
  )
}
