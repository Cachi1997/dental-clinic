import { Link } from 'react-router'
import {
  openingProfileOn,
  today,
  type OpeningProfile,
} from '@dental-clinic/shared'
import { primaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatUse } from './opening-profiles.format'
import {
  useMakeDefaultProfile,
  useOpeningProfiles,
} from './opening-profiles.queries'

const action =
  'cursor-pointer rounded-sm py-1 text-sm font-medium text-brand hover:underline disabled:cursor-default disabled:opacity-60'

export function OpeningProfilesPage() {
  const { data, error, isFetching, refetch } = useOpeningProfiles()

  return (
    <>
      <PageHeader
        title="Horarios"
        actions={
          <Link to="nuevo" className={primaryButton}>
            Nuevo perfil
          </Link>
        }
      />
      <p className="mb-5 max-w-2xl text-muted">
        Cada perfil es una semana de horarios. El perfil por defecto se repite
        todas las semanas, y uno con fechas lo reemplaza esos días.
      </p>
      {data ? (
        <ProfileList profiles={data} />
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

function ProfileList({ profiles }: { profiles: OpeningProfile[] }) {
  const { mutate: makeDefault, error, isPending } = useMakeDefaultProfile()
  const date = today()
  const current = openingProfileOn(profiles, date)

  return (
    <>
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {profiles.map((profile) => (
          <li
            key={profile.id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3"
          >
            <div className="min-w-0">
              <p className="font-medium wrap-anywhere">
                {profile.name}
                {profile === current && (
                  <span className="ml-2 inline-block rounded-full bg-brand-soft px-2 py-0.5 text-sm text-brand-dark">
                    En uso hoy
                  </span>
                )}
              </p>
              <p className="text-sm text-muted">{formatUse(profile, date)}</p>
            </div>
            <div className="flex flex-wrap gap-x-5">
              {/* One with dates is for those days only. */}
              {!profile.isDefault && !profile.startsOn && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => makeDefault(profile.id)}
                  className={action}
                >
                  Usar por defecto
                  <span className="sr-only"> {profile.name}</span>
                </button>
              )}
              <Link to={`nuevo?copiar=${profile.id}`} className={action}>
                Duplicar<span className="sr-only"> {profile.name}</span>
              </Link>
              <Link to={String(profile.id)} className={action}>
                Editar<span className="sr-only"> {profile.name}</span>
              </Link>
            </div>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error.message}
        </p>
      )}
    </>
  )
}
