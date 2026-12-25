import { NavLink, Outlet } from 'react-router'
import type { User } from '@dental-clinic/shared'
import { useLogout } from '../modules/auth/auth.queries'
import { RequireSession } from '../modules/auth/RequireSession'

const links = [
  { to: '/agenda', label: 'Agenda' },
  { to: '/pacientes', label: 'Pacientes' },
  { to: '/presupuestos', label: 'Presupuestos' },
  { to: '/profesionales', label: 'Profesionales' },
  { to: '/sillones', label: 'Sillones' },
  { to: '/horarios', label: 'Horarios' },
  { to: '/bloqueos', label: 'Bloqueos' },
  { to: '/prestaciones', label: 'Prestaciones' },
  { to: '/obras-sociales', label: 'Obras sociales' },
]

// The API also rejects the others: hiding the link is not what protects it.
const practitionerLinks = [
  { to: '/informes', label: 'Informes' },
  { to: '/usuarios', label: 'Usuarios' },
  { to: '/cambios', label: 'Historial de cambios' },
]

export function AppLayout() {
  return <RequireSession>{(user) => <Layout user={user} />}</RequireSession>
}

// The menu is a bar at the top on small screens and a sidebar from md up.
function Layout({ user }: { user: User }) {
  const items =
    user.role === 'PRACTITIONER' ? [...links, ...practitionerLinks] : links

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr] print:block">
      <a
        href="#content"
        className="sr-only z-10 rounded-md bg-surface px-4 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Ir al contenido
      </a>

      <header className="print:hidden border-b border-line bg-surface px-4 pt-4 md:border-r md:border-b-0 md:py-6">
        <div className="md:sticky md:top-6">
          <p className="flex items-center gap-3 font-semibold md:px-2">
            <img src="/favicon.svg" alt="" className="size-8" />
            Consultorio odontológico
          </p>

          <nav aria-label="Principal" className="mt-3 md:mt-8">
            <ul className="flex flex-wrap gap-1 md:flex-col">
              {items.map(({ to, label }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) =>
                      `block border-b-2 px-3 py-2 md:rounded-md md:border-b-0 ${
                        isActive
                          ? 'border-brand font-medium text-brand-dark md:bg-brand-soft'
                          : 'border-transparent text-muted hover:text-ink md:hover:bg-canvas'
                      }`
                    }
                  >
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <UserMenu user={user} />
        </div>
      </header>

      <main id="content" tabIndex={-1} className="min-w-0 outline-none">
        <div className="mx-auto max-w-5xl has-data-wide:max-w-none px-4 py-6 md:px-8 md:py-10 print:max-w-none print:p-0">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function UserMenu({ user }: { user: User }) {
  const { mutate: logout, isPending } = useLogout()

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 text-sm md:mt-6 md:flex-col md:items-start md:px-3">
      <p className="wrap-anywhere">
        {user.firstName} {user.lastName}
      </p>
      <NavLink to="/contrasena" className="text-brand hover:underline">
        Cambiar contraseña
      </NavLink>
      <button
        type="button"
        disabled={isPending}
        onClick={() => logout()}
        className="cursor-pointer text-brand hover:underline"
      >
        Salir
      </button>
    </div>
  )
}
