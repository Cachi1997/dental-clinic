import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

const PARAM = 'buscar'
const DELAY_MS = 300

// The search lives in the URL, so it survives a reload and the back button.
// `text` follows every keystroke; `search` changes when the user stops typing.
export const useSearchText = () => {
  const [params, setParams] = useSearchParams()
  const search = params.get(PARAM) ?? ''
  const [text, setText] = useState(search)

  // Clicking the menu link of the current page clears the URL from outside.
  const [lastSearch, setLastSearch] = useState(search)
  if (search !== lastSearch) {
    setLastSearch(search)
    if (search === '') setText('')
  }

  useEffect(() => {
    const next = text.trim()
    if (next === search) return

    const timer = setTimeout(() => {
      setParams(next ? { [PARAM]: next } : {}, { replace: true })
    }, DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, search, setParams])

  return { text, setText, search }
}
