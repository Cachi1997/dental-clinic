import { Link, useSearchParams } from 'react-router'
import { secondaryButton } from '../../components/button-styles'
import { pageUrl } from './patients-page'

type PagesProps = { page: number; pageCount: number; onChange: () => void }

export function Pages({ page, pageCount, onChange }: PagesProps) {
  const [params] = useSearchParams()

  return (
    <nav
      aria-label="Páginas"
      className="mt-4 flex flex-wrap items-center gap-4"
    >
      {page > 1 && (
        <Link
          to={pageUrl(params, page - 1)}
          onClick={onChange}
          className={secondaryButton}
        >
          Anterior
        </Link>
      )}
      <p className="tabular-nums">
        Página {page} de {pageCount}
      </p>
      {page < pageCount && (
        <Link
          to={pageUrl(params, page + 1)}
          onClick={onChange}
          className={secondaryButton}
        >
          Siguiente
        </Link>
      )}
    </nav>
  )
}
