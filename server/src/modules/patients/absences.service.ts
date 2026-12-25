import {
  dayStart,
  FREQUENT_ABSENCES,
  type PatientAbsences,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'

// The patients who miss often since a 'YYYY-MM-DD' day, first the ones who miss
// the most.
export const listFrequentAbsences = async (
  from: string,
): Promise<PatientAbsences[]> => {
  const startsAt = { gte: dayStart(from) }
  const missed = await prisma.appointment.groupBy({
    by: ['patientId'],
    where: { status: 'NO_SHOW', startsAt },
    _count: { _all: true },
    _max: { startsAt: true },
    having: { patientId: { _count: { gte: FREQUENT_ABSENCES } } },
  })

  const ids = missed.map(({ patientId }) => patientId)
  const [patients, attended] = await Promise.all([
    prisma.patient.findMany({
      where: { id: { in: ids } },
      select: { id: true, firstName: true, lastName: true, phone: true },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
    }),
    prisma.appointment.groupBy({
      by: ['patientId'],
      where: { status: 'ATTENDED', startsAt, patientId: { in: ids } },
      _count: { _all: true },
    }),
  ])

  const missedById = new Map(missed.map((row) => [row.patientId, row]))
  const attendedById = new Map(
    attended.map((row) => [row.patientId, row._count._all]),
  )

  return (
    patients
      .flatMap((patient) => {
        const row = missedById.get(patient.id)
        if (!row?._max.startsAt) return []
        return {
          patient,
          missed: row._count._all,
          attended: attendedById.get(patient.id) ?? 0,
          lastMissedAt: row._max.startsAt.toISOString(),
        }
      })
      // The sort is stable, so the ones with the same number stay by name.
      .sort((a, b) => b.missed - a.missed)
  )
}
