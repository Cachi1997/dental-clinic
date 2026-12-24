import { clinic } from '../lib/clinic'

// Only on paper, at the top of the sheet.
export function Letterhead() {
  return (
    <div className="mb-6 hidden items-center gap-4 border-b border-line pb-4 print:flex">
      <img src="/favicon.svg" alt="" className="size-12" />
      <div>
        <p className="text-xl font-semibold">{clinic.name}</p>
        <p className="text-sm">
          {clinic.address}. Teléfono: {clinic.phone}
        </p>
      </div>
    </div>
  )
}
