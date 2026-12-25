import { useLayoutEffect, useRef, useState } from 'react'
import { secondaryButton } from '../../components/button-styles'

const zooms = [1, 1.5, 2, 3, 4]

// At first the whole image is visible. When it is bigger, it scrolls.
export function ZoomableImage({ src, alt }: { src: string; alt: string }) {
  const [level, setLevel] = useState(0)
  const [isBroken, setIsBroken] = useState(false)
  const areaRef = useRef<HTMLDivElement>(null)
  // Which point of the image is in the middle, from 0 to 1.
  const centerRef = useRef({ x: 0.5, y: 0.5 })
  const size = `${zooms[level] * 100}%`

  // The same point stays in the middle.
  useLayoutEffect(() => {
    const area = areaRef.current
    if (!area) return
    const { x, y } = centerRef.current
    area.scrollLeft = x * area.scrollWidth - area.clientWidth / 2
    area.scrollTop = y * area.scrollHeight - area.clientHeight / 2
  }, [level])

  if (isBroken) {
    return (
      <p
        role="alert"
        className="flex min-h-0 flex-1 items-center justify-center bg-canvas p-4"
      >
        No se pudo mostrar la imagen.
      </p>
    )
  }

  return (
    <div className="relative min-h-0 flex-1 bg-ink">
      <div
        ref={areaRef}
        onScroll={({ currentTarget: area }) => {
          centerRef.current = {
            x: (area.scrollLeft + area.clientWidth / 2) / area.scrollWidth,
            y: (area.scrollTop + area.clientHeight / 2) / area.scrollHeight,
          }
        }}
        className="absolute inset-0 overflow-auto"
      >
        <div style={{ width: size, height: size }}>
          <img
            src={src}
            alt={alt}
            onError={() => setIsBroken(true)}
            className="size-full object-contain"
          />
        </div>
      </div>
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
        <button
          type="button"
          disabled={level === 0}
          onClick={() => setLevel(level - 1)}
          className={secondaryButton}
        >
          Alejar
        </button>
        <button
          type="button"
          disabled={level === zooms.length - 1}
          onClick={() => setLevel(level + 1)}
          className={secondaryButton}
        >
          Acercar
        </button>
      </div>
    </div>
  )
}
