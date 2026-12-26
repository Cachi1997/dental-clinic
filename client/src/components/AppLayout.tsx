import { useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Outlet } from 'react-router'
import type { User } from '@dental-clinic/shared'
import { RequireSession } from '../modules/auth/RequireSession'
import { MainMenu } from './MainMenu'
import { Modal } from './Modal'

export function AppLayout() {
  return <RequireSession>{(user) => <Layout user={user} />}</RequireSession>
}

const iconButton =
  'cursor-pointer rounded-md p-2 hover:bg-white/10 pointer-coarse:p-3'

// The menu is a sidebar where it fits. Otherwise a button at the top opens it
// over the page.
function Layout({ user }: { user: User }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  // Turning a tablet can make room for the sidebar, which hides the button.
  useEffect(() => {
    if (!isMenuOpen) return
    const closeIfSidebar = () => {
      if (menuButtonRef.current?.offsetParent === null) setIsMenuOpen(false)
    }
    window.addEventListener('resize', closeIfSidebar)
    return () => window.removeEventListener('resize', closeIfSidebar)
  }, [isMenuOpen])

  return (
    <div className="min-h-dvh sidebar:grid sidebar:grid-cols-[15rem_1fr] print:block">
      <a
        href="#content"
        className="sr-only z-10 rounded-md bg-surface px-4 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Ir al contenido
      </a>

      <header className="bg-brand-dark text-white print:hidden [&_:focus-visible]:outline-white">
        {/* On a low screen the sidebar scrolls apart from the page. */}
        <div className="px-4 py-2 [scrollbar-color:rgb(255_255_255/0.3)_transparent] [scrollbar-width:thin] sidebar:sticky sidebar:top-0 sidebar:max-h-dvh sidebar:overflow-y-auto sidebar:py-6">
          <div className="flex items-center gap-2">
            <button
              ref={menuButtonRef}
              type="button"
              aria-label="Abrir el menú"
              aria-haspopup="dialog"
              onClick={() => setIsMenuOpen(true)}
              className={`-ml-2 sidebar:hidden ${iconButton}`}
            >
              <Menu className="size-6" />
            </button>
            <Brand />
          </div>
          <div className="mt-6 hidden sidebar:block">
            <MainMenu user={user} />
          </div>
        </div>
      </header>
      {isMenuOpen && (
        <MenuDrawer user={user} onClose={() => setIsMenuOpen(false)} />
      )}

      <main id="content" tabIndex={-1} className="min-w-0 outline-none">
        <div className="mx-auto max-w-5xl has-data-wide:max-w-none px-4 py-6 sidebar:px-8 sidebar:py-10 print:max-w-none print:p-0">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function Brand({ id }: { id?: string }) {
  return (
    <p id={id} className="flex items-center gap-3 font-semibold sidebar:px-2">
      <img
        src="/favicon.svg"
        alt=""
        className="size-8 rounded-lg ring-1 ring-white/40"
      />
      Consultorio odontológico
    </p>
  )
}

// It slides in from the side of its button.
function MenuDrawer({ user, onClose }: { user: User; onClose: () => void }) {
  return (
    <Modal
      labelledBy="menu-title"
      onClose={onClose}
      className="mr-auto h-dvh max-h-none w-72 max-w-[85vw] [scrollbar-color:rgb(255_255_255/0.3)_transparent] [scrollbar-width:thin] bg-brand-dark text-white shadow-xl transition-transform duration-200 backdrop:bg-ink/50 motion-reduce:transition-none starting:-translate-x-full [&_:focus-visible]:outline-white"
    >
      <div className="min-h-full px-4 pt-2 pb-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Brand id="menu-title" />
          <button
            type="button"
            aria-label="Cerrar el menú"
            onClick={onClose}
            className={`-mr-2 ${iconButton}`}
          >
            <X className="size-6" />
          </button>
        </div>
        <MainMenu user={user} onLeave={onClose} />
      </div>
    </Modal>
  )
}
