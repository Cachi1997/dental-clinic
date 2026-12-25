import {
  PATIENTS_PER_PAGE,
  type DraftPatient,
  type Patient,
  type PatientsPage,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { isUniqueViolation } from '../../lib/prisma-errors'
import { normalizeForSearch } from '../../lib/search'

type PlanProblem = 'plan_not_found' | 'plan_inactive'

export type CreatePatientResult =
  | { ok: true; patient: Patient }
  | { ok: false; reason: 'document_taken' | PlanProblem }

export type UpdatePatientResult =
  | { ok: true; patient: Patient }
  | { ok: false; reason: 'not_found' | 'document_taken' | PlanProblem }

const withPlan = {
  insurancePlan: {
    select: { code: true, insurer: { select: { id: true, name: true } } },
  },
} satisfies Prisma.PatientInclude

type PatientRow = Prisma.PatientGetPayload<{ include: typeof withPlan }>

// The database stores DATE columns as a Date at midnight UTC; the API uses
// 'YYYY-MM-DD' strings.
const toPatient = (row: PatientRow): Patient => ({
  id: row.id,
  firstName: row.firstName,
  lastName: row.lastName,
  documentType: row.documentType,
  documentNumber: row.documentNumber,
  birthDate: row.birthDate?.toISOString().slice(0, 10) ?? null,
  phone: row.phone,
  email: row.email,
  address: row.address,
  insurancePlanId: row.insurancePlanId,
  insurancePlan: row.insurancePlan,
  memberNumber: row.memberNumber,
  guardian: row.guardian,
  alert: row.alert,
})

// search_text is recalculated on every create and update, so it always matches
// the current name.
const toData = (draft: DraftPatient) => ({
  ...draft,
  birthDate: draft.birthDate ? new Date(draft.birthDate) : null,
  searchText: normalizeForSearch(`${draft.firstName} ${draft.lastName}`),
})

// Each word of the search has to match the name or the start of the document
// number, so "ana perez", "Pérez" and "30123" all work. Names are compared
// without accents through search_text.
const searchFilter = (search: string): Prisma.PatientWhereInput => ({
  AND: search
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => ({
      OR: [
        { searchText: { contains: normalizeForSearch(term) } },
        {
          documentNumber: {
            startsWith: term.replace(/\./g, '').toUpperCase(),
          },
        },
      ],
    })),
})

// A patient can only be assigned a plan that exists and is active. A patient
// who already has a plan keeps it even after the plan is deactivated.
const checkPlan = async (
  planId: number | null,
  currentPlanId: number | null = null,
): Promise<PlanProblem | null> => {
  if (planId === null || planId === currentPlanId) return null

  const plan = await prisma.insurancePlan.findUnique({
    where: { id: planId },
    select: { isActive: true },
  })
  if (!plan) return 'plan_not_found'
  if (!plan.isActive) return 'plan_inactive'
  return null
}

// The id decides between two patients with the same name. Without it, one could
// appear on two pages and the other on none.
const byName = [
  { lastName: 'asc' },
  { firstName: 'asc' },
  { id: 'asc' },
] satisfies Prisma.PatientOrderByWithRelationInput[]

export const listAllPatients = async (): Promise<Patient[]> => {
  const rows = await prisma.patient.findMany({
    orderBy: byName,
    include: withPlan,
  })
  return rows.map(toPatient)
}

// Pages start at 1.
export const listPatients = async (
  search = '',
  page = 1,
): Promise<PatientsPage> => {
  const where = searchFilter(search)
  const [rows, total] = await Promise.all([
    prisma.patient.findMany({
      where,
      orderBy: byName,
      include: withPlan,
      skip: (page - 1) * PATIENTS_PER_PAGE,
      take: PATIENTS_PER_PAGE,
    }),
    prisma.patient.count({ where }),
  ])
  return { patients: rows.map(toPatient), total }
}

export const findPatient = async (id: number): Promise<Patient | null> => {
  const row = await prisma.patient.findUnique({
    where: { id },
    include: withPlan,
  })
  return row ? toPatient(row) : null
}

export const createPatient = async (
  draft: DraftPatient,
): Promise<CreatePatientResult> => {
  const planProblem = await checkPlan(draft.insurancePlanId)
  if (planProblem) return { ok: false, reason: planProblem }

  try {
    const row = await prisma.patient.create({
      data: toData(draft),
      include: withPlan,
    })
    return { ok: true, patient: toPatient(row) }
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: 'document_taken' }
    throw error
  }
}

export const updatePatient = async (
  id: number,
  draft: DraftPatient,
): Promise<UpdatePatientResult> => {
  const current = await prisma.patient.findUnique({
    where: { id },
    select: { insurancePlanId: true },
  })
  if (!current) return { ok: false, reason: 'not_found' }

  const planProblem = await checkPlan(
    draft.insurancePlanId,
    current.insurancePlanId,
  )
  if (planProblem) return { ok: false, reason: planProblem }

  try {
    const row = await prisma.patient.update({
      where: { id },
      data: toData(draft),
      include: withPlan,
    })
    return { ok: true, patient: toPatient(row) }
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: 'document_taken' }
    throw error
  }
}
