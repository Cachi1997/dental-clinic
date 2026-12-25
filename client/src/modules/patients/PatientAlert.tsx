import type { Patient } from '@dental-clinic/shared'

// What has to be seen before attending the patient, such as an allergy.
export function PatientAlert({ patient }: { patient: Patient }) {
  if (!patient.alert) return null

  return (
    <section
      aria-labelledby="patient-alert"
      className="mb-6 rounded-lg border border-warning bg-warning-soft px-4 py-3"
    >
      <h2 id="patient-alert" className="font-semibold text-warning">
        Alerta
      </h2>
      <p className="whitespace-pre-line wrap-anywhere">{patient.alert}</p>
    </section>
  )
}
