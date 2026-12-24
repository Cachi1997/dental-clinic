import { zodResolver } from '@hookform/resolvers/zod'
import { useController, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import {
  draftTreatmentPlanSchema,
  type DraftTreatmentPlan,
  type Patient,
  type Practitioner,
  type Procedure,
  type TreatmentPlan,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { SelectField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { showApiError } from '../../lib/form-errors'
import { formatPrice } from '../../lib/price'
import { PatientPicker } from '../appointments/PatientPicker'
import { ProcedureRows } from '../procedures/ProcedureRows'
import { PlanItemsTable } from './PlanItemsTable'
import {
  describeCoverage,
  previewLines,
  toQuantities,
} from './treatment-plans.format'
import { usePatientCoverages } from './treatment-plans.queries'

type TreatmentPlanFormProps = {
  practitioners: Practitioner[]
  procedures: Procedure[]
  // When it starts from the page of a patient.
  patient?: Patient
  // When correcting one that exists. Its patient does not change.
  plan?: TreatmentPlan
  onSave: (draft: DraftTreatmentPlan) => Promise<void>
  cancelTo: string
}

export function TreatmentPlanForm({
  practitioners,
  procedures,
  patient,
  plan,
  onSave,
  cancelTo,
}: TreatmentPlanFormProps) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DraftTreatmentPlan>({
    resolver: zodResolver(draftTreatmentPlanSchema),
    defaultValues: plan
      ? {
          patientId: plan.patient.id,
          practitionerId: plan.practitioner.id,
          procedures: toQuantities(plan.items),
        }
      : { patientId: patient?.id, procedures: [] },
  })
  const {
    field: { ref: patientRef, value, onChange: onPatientChange },
  } = useController({ control, name: 'patientId' })
  // Nothing is chosen at the beginning, whatever the type says.
  const patientId = value as number | undefined
  const {
    field: { ref: chosenRef, value: chosen, onChange: onChosenChange },
  } = useController({ control, name: 'procedures' })
  const { data: coverages, error: coveragesError } =
    usePatientCoverages(patientId)

  const lines = coverages
    ? previewLines(chosen, procedures, coverages.coverages, plan?.items)
    : []

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await onSave(draft)
    } catch (error) {
      showApiError(error, setError, 'patientId')
    }
  })

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-3xl space-y-5"
    >
      {plan ? (
        <div>
          <p className="mb-1 font-medium">Paciente</p>
          <p className="wrap-anywhere">
            {plan.patient.lastName}, {plan.patient.firstName}
          </p>
        </div>
      ) : (
        <PatientPicker
          ref={patientRef}
          defaultPatient={patient}
          onChange={onPatientChange}
          error={errors.patientId?.message}
        />
      )}
      <SelectField
        label="Profesional"
        required
        error={errors.practitionerId?.message}
        {...register('practitionerId', { valueAsNumber: true })}
      >
        <option value="">Elegí un profesional</option>
        {practitioners.map(({ id, firstName, lastName }) => (
          <option key={id} value={id}>
            {lastName}, {firstName}
          </option>
        ))}
      </SelectField>
      <ProcedureRows
        ref={chosenRef}
        procedures={procedures}
        value={chosen}
        onChange={onChosenChange}
        describe={({ price }) => formatPrice(price)}
        required
        errors={errors.procedures}
      />
      {patientId !== undefined && (
        <section aria-labelledby="preview-title">
          <h2 id="preview-title" className="font-medium">
            Así queda el presupuesto
          </h2>
          {/* Always there, so screen readers announce the text when it
              changes. */}
          <p role="status" className="mb-3 text-sm text-muted">
            {coverages
              ? describeCoverage(coverages)
              : coveragesError
                ? `No se pudo consultar la cobertura. ${coveragesError.message}`
                : 'Consultando la cobertura…'}
          </p>
          {plan && (
            <p className="mb-3 text-sm text-muted">
              Lo que ya estaba conserva su precio y su cobertura. Lo que
              agregues toma los de hoy.
            </p>
          )}
          {lines.length > 0 && <PlanItemsTable lines={lines} />}
        </section>
      )}
      <FormActions
        error={errors.root?.message}
        isSubmitting={isSubmitting}
        cancel={
          <Link to={cancelTo} className={secondaryButton}>
            Cancelar
          </Link>
        }
      />
    </form>
  )
}
