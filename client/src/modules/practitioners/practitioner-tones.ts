import type { Practitioner } from '@dental-clinic/shared'

export type Tone = { solid: string; border: string; soft: string }

const tones: Tone[] = [
  { solid: 'bg-tone-1', border: 'border-tone-1', soft: 'bg-tone-1-soft' },
  { solid: 'bg-tone-2', border: 'border-tone-2', soft: 'bg-tone-2-soft' },
  { solid: 'bg-tone-3', border: 'border-tone-3', soft: 'bg-tone-3-soft' },
  { solid: 'bg-tone-4', border: 'border-tone-4', soft: 'bg-tone-4-soft' },
  { solid: 'bg-tone-5', border: 'border-tone-5', soft: 'bg-tone-5-soft' },
]

// The ones after the fifth share it: more colors would look alike.
const neutral: Tone = {
  solid: 'bg-muted',
  border: 'border-muted',
  soft: 'bg-line/60',
}

// The color of a practitioner, by the order in which they were added, so it
// stays the same when somebody else is added or stops working.
export const toneOf = (
  practitioners: Pick<Practitioner, 'id'>[],
  id: number,
): Tone => {
  const ids = practitioners.map((item) => item.id).sort((a, b) => a - b)
  return tones[ids.indexOf(id)] ?? neutral
}
