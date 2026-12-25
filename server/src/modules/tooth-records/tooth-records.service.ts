import type { DraftToothRecord, ToothRecord } from '@dental-clinic/shared'
import { prisma } from '../../prisma'

// Null when the patient does not exist. The last record goes first.
export const listToothRecords = async (
  patientId: number,
): Promise<ToothRecord[] | null> => {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: {
      toothRecords: {
        include: {
          practitioner: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { id: 'desc' },
      },
    },
  })
  return (
    patient?.toothRecords.map((row) => ({
      id: row.id,
      toothCode: row.toothCode,
      condition: row.condition,
      surfaces: {
        buccal: row.buccal,
        lingual: row.lingual,
        mesial: row.mesial,
        distal: row.distal,
        occlusal: row.occlusal,
      },
      notes: row.notes,
      recordedAt: row.recordedAt.toISOString(),
      practitioner: row.practitioner,
    })) ?? null
  )
}

// Returns all the records of the patient, or null when there is no patient.
export const createToothRecords = async (
  patientId: number,
  practitionerId: number,
  records: DraftToothRecord[],
): Promise<ToothRecord[] | null> => {
  if ((await prisma.patient.count({ where: { id: patientId } })) === 0) {
    return null
  }
  await prisma.toothRecord.createMany({
    data: records.map(({ surfaces, ...record }) => ({
      ...record,
      ...surfaces,
      patientId,
      practitionerId,
    })),
  })
  return listToothRecords(patientId)
}
