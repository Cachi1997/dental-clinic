import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import type { User } from '@dental-clinic/shared'
import { useLogout } from '../modules/auth/auth.queries'
import { RequireSession } from '../modules/auth/RequireSession'
import { secondaryButton } from './button-styles'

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

// The menu opens with a button at the top, or is a sidebar where it fits.
function Layout({ user }: { user: User }) {
  // Only matters when it is not a sidebar.
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const items =
    user.role === 'PRACTITIONER' ? [...links, ...practitionerLinks] : links

  return (
    <div className="min-h-dvh sidebar:grid sidebar:grid-cols-[15rem_1fr] print:block">
      <a
        href="#content"
        className="sr-only z-10 rounded-md bg-surface px-4 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Ir al contenido
      </a>

      <header className="print:hidden border-b border-line bg-surface px-4 py-3 sidebar:border-r sidebar:border-b-0 sidebar:py-6">
        <div className="sidebar:sticky sidebar:top-6">
          <div className="flex items-center justify-between gap-4">
            <p className="flex items-center gap-3 font-semibold sidebar:px-2">
              <img src="/favicon.svg" alt="" className="size-8" />
              Consultorio odontológico
            </p>
            <button
              type="button"
              aria-expanded={isMenuOpen}
              aria-controls="menu"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className={`sidebar:hidden ${secondaryButton}`}
            >
              Menú
            </button>
          </div>

          <div
            id="menu"
            className={isMenuOpen ? undefined : 'hidden sidebar:block'}
          >
            <nav aria-label="Principal" className="mt-3 sidebar:mt-8">
              <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3 sidebar:flex sidebar:flex-col">
                {items.map(({ to, label }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      onClick={() => setIsMenuOpen(false)}
                      className={({ isActive }) =>
                        `block rounded-md px-3 py-2 pointer-coarse:py-3 ${
                          isActive
                            ? 'bg-brand-soft font-medium text-brand-dark'
                            : 'text-muted hover:bg-canvas hover:text-ink'
                        }`
                      }
                    >
                      {label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <UserMenu user={user} onLeave={() => setIsMenuOpen(false)} />
          </div>
        </div>
      </header>

      <main id="content" tabIndex={-1} className="min-w-0 outline-none">
        <div className="mx-auto max-w-5xl has-data-wide:max-w-none px-4 py-6 sidebar:px-8 sidebar:py-10 print:max-w-none print:p-0">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

const menuAction =
  'cursor-pointer text-brand hover:underline pointer-coarse:py-3.5'

function UserMenu({ user, onLeave }: { user: User; onLeave: () => void }) {
  const { mutate: logout, isPending } = useLogout()

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-sm mt-3 px-3 sidebar:mt-6 sidebar:flex-col sidebar:items-start">
      <p className="wrap-anywhere">
        {user.firstName} {user.lastName}
      </p>
      <NavLink to="/contrasena" onClick={onLeave} className={menuAction}>
        Cambiar contraseña
      </NavLink>
      <button
        type="button"
        disabled={isPending}
        onClick={() => logout()}
        className={menuAction}
      >
        Salir
      </button>
    </div>
  )
}
