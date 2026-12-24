import { useNavigate, useSearchParams } from 'react-router'
import { weekdays } from '@dental-clinic/shared'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePractitioners } from '../practitioners/practitioners.queries'
import {
  useCreateOpeningProfile,
  useOpeningProfiles,
} from './opening-profiles.queries'
import { OpeningProfileForm } from './OpeningProfileForm'
import { findOwner, OWNER_PARAM, ownerName, profilesUrl } from './profile-owner'

const closedWeek = weekdays.map((weekday) => ({ weekday, ranges: [] }))

// It starts with the hours of the profile in ?copiar=, or with the default ones
// of its owner, or of the clinic.
export function NewOpeningProfilePage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const profiles = useOpeningProfiles()
  const practitioners = usePractitioners()
  const { mutateAsync: createProfile } = useCreateOpeningProfile()
  const owner = findOwner(practitioners.data ?? [], params.get(OWNER_PARAM))
  const practitionerId = owner?.id ?? null
  const list = profilesUrl(practitionerId)
  const failed = [profiles, practitioners].find(({ error }) => error)

  const findDefault = (ownerId: number | null) =>
    profiles.data?.find(
      (item) => item.isDefault && item.practitionerId === ownerId,
    )
  const source =
    profiles.data?.find(({ id }) => String(id) === params.get('copiar')) ??
    findDefault(practitionerId) ??
    findDefault(null)

  return (
    <>
      <PageHeader
        title="Nuevo perfil de horarios"
        back={{ to: list, label: 'Horarios' }}
      />
      {profiles.data && practitioners.data ? (
        <>
          <p className="mb-5 text-muted">
            Para: {ownerName(owner)}.
            {source && ` Empieza con los horarios de "${source.name}".`}
          </p>
          <OpeningProfileForm
            defaultValues={{
              name: '',
              startsOn: null,
              endsOn: null,
              days: source?.days ?? closedWeek,
            }}
            cancelTo={list}
            onSave={async (draft) => {
              await createProfile({ ...draft, practitionerId })
              await navigate(list, { replace: true })
            }}
          />
        </>
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando horarios…</Loading>
      )}
    </>
  )
}
