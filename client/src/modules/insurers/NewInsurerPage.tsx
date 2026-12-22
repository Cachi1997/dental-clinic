import { useNavigate } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { InsurerForm } from './InsurerForm'
import { useSaveInsurer } from './insurers.queries'

const LIST = '/obras-sociales'

export function NewInsurerPage() {
  const navigate = useNavigate()
  const { mutateAsync: createInsurer } = useSaveInsurer()

  return (
    <>
      <PageHeader
        title="Nueva obra social"
        back={{ to: LIST, label: 'Obras sociales' }}
      />
      <InsurerForm
        defaultValues={{
          name: '',
          phone: null,
          hasAgreement: true,
          agreementSince: null,
        }}
        cancelTo={LIST}
        // The next step is adding its plans, on the insurer page.
        onSave={async (draft) => {
          const { id } = await createInsurer(draft)
          await navigate(`${LIST}/${id}`, { replace: true })
        }}
      />
    </>
  )
}
