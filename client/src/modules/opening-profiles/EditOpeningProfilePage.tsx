import { useNavigate, useParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import {
  useOpeningProfiles,
  useSaveOpeningProfile,
} from './opening-profiles.queries'
import { OpeningProfileForm } from './OpeningProfileForm'

const LIST = '/horarios'

export function EditOpeningProfilePage() {
  const id = Number(useParams().profileId)
  const navigate = useNavigate()
  const { data, error, isFetchedAfterMount, isFetching, refetch } =
    useOpeningProfiles()
  const { mutateAsync: updateProfile } = useSaveOpeningProfile(id)
  const profile = data?.find((item) => item.id === id)

  return (
    <>
      <PageHeader
        title="Editar perfil de horarios"
        back={{ to: LIST, label: 'Horarios' }}
      />
      {/* The form copies the data once, when it appears, so it waits for the
          current version instead of starting from a cached one. */}
      {data && isFetchedAfterMount ? (
        profile ? (
          <OpeningProfileForm
            defaultValues={profile}
            isDefault={profile.isDefault}
            cancelTo={LIST}
            onSave={async (draft) => {
              await updateProfile(draft)
              await navigate(LIST, { replace: true })
            }}
          />
        ) : (
          <p>Perfil de horarios no encontrado.</p>
        )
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
