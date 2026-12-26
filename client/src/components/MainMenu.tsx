import { useId, useState } from 'react'
import {
  Armchair,
  Ban,
  CalendarDays,
  ChartColumn,
  ChevronDown,
  Clock,
  FileText,
  History,
  IdCard,
  KeyRound,
  ShieldPlus,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import type { User } from '@dental-clinic/shared'
import { useLogout } from '../modules/auth/auth.queries'
import { Avatar } from './Avatar'
import { ToothIcon } from './ToothIcon'

type MenuLink = {
  to: string
  label: string
  icon: LucideIcon | typeof ToothIcon
}

type MenuGroup = { title: string; links: MenuLink[] }

const groups: MenuGroup[] = [
  {
    title: 'Atención',
    links: [
      { to: '/agenda', label: 'Agenda', icon: CalendarDays },
      { to: '/pacientes', label: 'Pacientes', icon: Users },
      { to: '/presupuestos', label: 'Presupuestos', icon: FileText },
    ],
  },
  {
    title: 'Consultorio',
    links: [
      { to: '/profesionales', label: 'Profesionales', icon: IdCard },
      { to: '/sillones', label: 'Sillones', icon: Armchair },
      { to: '/horarios', label: 'Horarios', icon: Clock },
      { to: '/bloqueos', label: 'Bloqueos', icon: Ban },
    ],
  },
  {
    title: 'Precios y coberturas',
    links: [
      { to: '/prestaciones', label: 'Prestaciones', icon: ToothIcon },
      { to: '/obras-sociales', label: 'Obras sociales', icon: ShieldPlus },
    ],
  },
]

// The API also rejects the others: hiding the links is not what protects them.
const practitionerGroup: MenuGroup = {
  title: 'Administración',
  links: [
    { to: '/informes', label: 'Informes', icon: ChartColumn },
    { to: '/usuarios', label: 'Usuarios', icon: KeyRound },
    { to: '/cambios', label: 'Historial de cambios', icon: History },
  ],
}

type MainMenuProps = {
  user: User
  // When something is chosen, for the menu that covers the page.
  onLeave?: () => void
}

export function MainMenu({ user, onLeave }: MainMenuProps) {
  const shown =
    user.role === 'PRACTITIONER' ? [...groups, practitionerGroup] : groups

  return (
    <>
      <nav aria-label="Principal" className="space-y-3">
        {shown.map((group) => (
          <Group key={group.title} group={group} onLeave={onLeave} />
        ))}
      </nav>
      <UserMenu user={user} onLeave={onLeave} />
    </>
  )
}

// Open until somebody folds it. This device remembers it.
function Group({
  group: { title, links },
  onLeave,
}: {
  group: MenuGroup
  onLeave?: () => void
}) {
  const id = useId()
  const key = `menu-folded:${title}`
  const [isOpen, setIsOpen] = useState(() => localStorage.getItem(key) === null)
  const { pathname } = useLocation()
  // So that a folded group still says where the user is.
  const hasCurrent = links.some(({ to }) => `${pathname}/`.startsWith(`${to}/`))

  const toggle = () => {
    if (isOpen) localStorage.setItem(key, 'yes')
    else localStorage.removeItem(key)
    setIsOpen(!isOpen)
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={toggle}
        className={`flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-1 text-left text-sm font-medium hover:bg-white/10 hover:text-white pointer-coarse:py-3 ${
          hasCurrent && !isOpen ? 'bg-white/15 text-white' : 'text-white/70'
        }`}
      >
        {title}
        <ChevronDown
          className={`size-4 shrink-0 ${isOpen ? '' : '-rotate-90'}`}
        />
      </button>
      <ul id={id} hidden={!isOpen} className="mt-1 space-y-0.5">
        {links.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              onClick={onLeave}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-1.5 pointer-coarse:py-3 ${
                  isActive
                    ? 'bg-white font-medium text-brand-dark'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="size-5 shrink-0" strokeWidth={1.75} />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

const menuAction =
  'cursor-pointer text-white/85 hover:text-white hover:underline pointer-coarse:py-3.5'

function UserMenu({ user, onLeave }: MainMenuProps) {
  const { mutate: logout, isPending } = useLogout()

  return (
    <div className="mt-6 flex flex-col items-start gap-y-1 border-t border-white/20 px-3 pt-3 text-sm">
      <p className="flex min-w-0 items-center gap-3 font-medium wrap-anywhere mb-1">
        <Avatar person={user} className="bg-white/15 text-white" />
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
