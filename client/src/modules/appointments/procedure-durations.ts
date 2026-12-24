import type { DraftAppointment, Procedure } from '@dental-clinic/shared'

// How long the procedures of an appointment take together. 0 when none is
// chosen yet.
export const sumDurations = (
  items: DraftAppointment['procedures'],
  procedures: Procedure[],
) =>
  items.reduce((total, { procedureId, quantity }) => {
    const procedure = procedures.find(({ id }) => id === procedureId)
    return total + (procedure?.durationMinutes ?? 0) * quantity
  }, 0)
