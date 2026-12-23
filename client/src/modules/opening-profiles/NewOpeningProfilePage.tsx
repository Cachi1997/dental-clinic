import { useNavigate, useSearchParams } from 'react-router'
import { weekdays } from '@dental-clinic/shared'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import {
  useOpeningProfiles,
  useSaveOpeningProfile,
} from './opening-profiles.queries'
import { OpeningProfileForm } from './OpeningProfileForm'

const LIST = '/horarios'

const closedWeek = weekdays.map((weekday) => ({ weekday, ranges: [] }))

// It starts with the hours of the profile in ?copiar=, or with the ones of the
// default profile.
export function NewOpeningProfilePage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { data, error, isFetching, refetch } = useOpeningProfiles()
  const { mutateAsync: createProfile } = useSaveOpeningProfile()
  const source =
    data?.find(({ id }) => String(id) === params.get('copiar')) ??
    data?.find(({ isDefault }) => isDefault)

  return (
    <>
      <PageHeader
        title="Nuevo perfil de horarios"
        back={{ to: LIST, label: 'Horarios' }}
      />
      {data ? (
        <>
          {source && (
            <p className="mb-5 text-muted">
              Empieza con los horarios de {source.name}.
            </p>
          )}
          <OpeningProfileForm
            defaultValues={{
              name: '',
              startsOn: null,
              endsOn: null,
              days: source?.days ?? closedWeek,
            }}
            cancelTo={LIST}
            onSave={async (draft) => {
              await createProfile(draft)
              await navigate(LIST, { replace: true })
            }}
          />
        </>
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando horarios…</Loading>
      )}
    </>
  )
}
