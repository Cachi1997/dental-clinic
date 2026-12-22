import { useNavigate } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { PatientForm } from './PatientForm'
import { useSavePatient } from './patients.queries'

const LIST = '/pacientes'

export function NewPatientPage() {
  const navigate = useNavigate()
  const { mutateAsync: createPatient } = useSavePatient()

  return (
    <>
      <PageHeader
        title="Nuevo paciente"
        back={{ to: LIST, label: 'Pacientes' }}
      />
      <PatientForm
        cancelTo={LIST}
        onSave={async (draft) => {
          const { id } = await createPatient(draft)
          await navigate(`${LIST}/${id}`, { replace: true })
        }}
      />
    </>
  )
}
