import { useNavigate, useParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePractitioners } from '../practitioners/practitioners.queries'
import {
  useOpeningProfiles,
  useUpdateOpeningProfile,
} from './opening-profiles.queries'
import { OpeningProfileForm } from './OpeningProfileForm'
import { findOwner, ownerName, profilesUrl } from './profile-owner'

export function EditOpeningProfilePage() {
  const id = Number(useParams().profileId)
  const navigate = useNavigate()
  const { data, error, isFetchedAfterMount, isFetching, refetch } =
    useOpeningProfiles()
  const { data: practitioners } = usePractitioners()
  const { mutateAsync: updateProfile } = useUpdateOpeningProfile(id)
  const profile = data?.find((item) => item.id === id)
  const list = profilesUrl(profile?.practitionerId ?? null)
  const owner =
    profile && findOwner(practitioners ?? [], profile.practitionerId)

  return (
    <>
      <PageHeader
        title="Editar perfil de horarios"
        back={{ to: list, label: 'Horarios' }}
      />
      {/* The form copies the data once, when it appears, so it waits for the
          current version instead of starting from a cached one. */}
      {data && isFetchedAfterMount ? (
        profile ? (
          <>
            {owner && (
              <p className="mb-5 text-muted">Para: {ownerName(owner)}.</p>
            )}
            <OpeningProfileForm
              defaultValues={profile}
              isDefault={profile.isDefault}
              cancelTo={list}
              onSave={async (draft) => {
                await updateProfile(draft)
                await navigate(list, { replace: true })
              }}
            />
          </>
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
