import {
  CLINIC_TIME_ZONE,
  dayStart,
  PATIENTS_PER_PAGE,
  today,
  type OverduePage,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'

type Row = {
  id: number
  firstName: string
  lastName: string
  phone: string
  guardian: string | null
  lastVisitOn: string
}

// The patients whose last visit was more than some months ago, except the ones
// who already have an appointment. Who has just reached the limit goes first.
//
// In SQL because the last visit is in three tables: somebody can be treated
// without an appointment, or without a clinical note.
export const listOverduePatients = async (
  months: number,
  page = 1,
): Promise<OverduePage> => {
  const date = today()
  const rows = await prisma.$queryRaw<Row[]>`
    WITH visits AS (
      SELECT patient_id, (starts_at AT TIME ZONE ${CLINIC_TIME_ZONE})::date AS day
      FROM appointments
      WHERE status = 'ATTENDED'
      UNION ALL
      -- A correction is written later, but it is about the same visit.
      SELECT patient_id, (recorded_at AT TIME ZONE ${CLINIC_TIME_ZONE})::date
      FROM clinical_notes
      WHERE corrects_id IS NULL
      UNION ALL
      SELECT plan.patient_id, item.performed_on
      FROM treatment_plan_items item
      JOIN treatment_plans plan ON plan.id = item.treatment_plan_id
      WHERE item.performed_on IS NOT NULL AND plan.status <> 'VOIDED'
    ),
    last_visits AS (
      SELECT patient_id, max(day) AS day
      FROM visits
      GROUP BY patient_id
      HAVING max(day) < ${date}::date - make_interval(months => ${months}::int)
    )
    SELECT
      patient.id,
      patient.first_name AS "firstName",
      patient.last_name AS "lastName",
      patient.phone,
      patient.guardian,
      last_visits.day::text AS "lastVisitOn"
    FROM last_visits
    JOIN patients patient ON patient.id = last_visits.patient_id
    WHERE NOT EXISTS (
      SELECT 1 FROM appointments
      WHERE appointments.patient_id = patient.id
        AND status = 'SCHEDULED'
        AND starts_at >= ${dayStart(date)}
    )
    ORDER BY last_visits.day DESC, patient.last_name, patient.first_name, patient.id`

  const first = (page - 1) * PATIENTS_PER_PAGE
  return {
    patients: rows
      .slice(first, first + PATIENTS_PER_PAGE)
      .map(({ lastVisitOn, ...patient }) => ({ patient, lastVisitOn })),
    total: rows.length,
  }
}
