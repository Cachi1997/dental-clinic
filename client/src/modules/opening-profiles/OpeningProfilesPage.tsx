import { Fragment } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  openingProfileOn,
  today,
  type OpeningProfile,
  type Practitioner,
} from '@dental-clinic/shared'
import { primaryButton } from '../../components/button-styles'
import { SelectField } from '../../components/fields'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { formatUse } from './opening-profiles.format'
import {
  useOpeningProfiles,
  useSetDefaultProfile,
} from './opening-profiles.queries'
import { OutsideHoursNotice } from './OutsideHoursNotice'
import { findOwner, OWNER_PARAM, ownerName } from './profile-owner'

const action =
  'cursor-pointer rounded-sm py-1 text-sm font-medium text-brand hover:underline disabled:cursor-default disabled:opacity-60'

export function OpeningProfilesPage() {
  const [params, setParams] = useSearchParams()
  const profiles = useOpeningProfiles()
  const practitioners = usePractitioners()
  const owner = findOwner(practitioners.data ?? [], params.get(OWNER_PARAM))
  const failed = [profiles, practitioners].find(({ error }) => error)

  return (
    <>
      <PageHeader
        title="Horarios"
        actions={
          <Link
            to={owner ? `nuevo?${OWNER_PARAM}=${owner.id}` : 'nuevo'}
            className={primaryButton}
          >
            Nuevo perfil
          </Link>
        }
      />
      <p className="mb-5 max-w-2xl text-muted">
        Cada perfil es una semana de horarios. El perfil por defecto se repite
        todas las semanas, y uno con fechas lo reemplaza esos días.
      </p>
      {profiles.data && practitioners.data ? (
        <>
          <div className="mb-5 max-w-sm">
            <SelectField
              label="Horarios de"
              required
              value={owner?.id ?? ''}
              onChange={({ target: { value } }) =>
                setParams(value ? { [OWNER_PARAM]: value } : {}, {
                  replace: true,
                })
              }
            >
              <option value="">Consultorio</option>
              {practitioners.data
                .filter((item) => item.isActive || item === owner)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {ownerName(item)}
                  </option>
                ))}
            </SelectField>
          </div>
          {/* Another owner starts without the state of the previous one. */}
          <Fragment key={owner?.id}>
            <OutsideHoursNotice
              profiles={profiles.data}
              practitionerId={owner?.id ?? null}
            />
            <OwnerProfiles profiles={profiles.data} owner={owner} />
          </Fragment>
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

type OwnerProfilesProps = {
  profiles: OpeningProfile[]
  // Without a practitioner, the profiles are the ones of the clinic.
  owner: Practitioner | undefined
}

function OwnerProfiles({ profiles, owner }: OwnerProfilesProps) {
  const { mutate: setDefault, error, isPending } = useSetDefaultProfile()
  const date = today()
  const ownerId = owner?.id ?? null
  const own = profiles.filter((item) => item.practitionerId === ownerId)
  const current = openingProfileOn(profiles, date, ownerId)

  return (
    <>
      {owner && !current && (
        <p className="mb-4">
          {owner.lastName} usa hoy los horarios del consultorio.
        </p>
      )}
      {own.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {own.map((profile) => (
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
                    onClick={() =>
                      setDefault({ id: profile.id, isDefault: true })
                    }
                    className={action}
                  >
                    Usar por defecto
                    <span className="sr-only"> {profile.name}</span>
                  </button>
                )}
                {/* The clinic always needs a default. */}
                {profile.isDefault && owner && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      setDefault({ id: profile.id, isDefault: false })
                    }
                    className={action}
                  >
                    Usar el del consultorio
                    <span className="sr-only"> en vez de {profile.name}</span>
                  </button>
                )}
                <Link
                  to={`nuevo?${new URLSearchParams({
                    ...(owner && { [OWNER_PARAM]: String(owner.id) }),
                    copiar: String(profile.id),
                  })}`}
                  className={action}
                >
                  Duplicar<span className="sr-only"> {profile.name}</span>
                </Link>
                <Link to={String(profile.id)} className={action}>
                  Editar<span className="sr-only"> {profile.name}</span>
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error.message}
        </p>
      )}
    </>
  )
}
