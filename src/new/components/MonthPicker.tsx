import { monthLabel, shiftMonth } from "../../lib/book"

export default function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const arrow = "grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-slate-400 bg-white text-2xl"
  return (
    <div className="flex items-center justify-between gap-3">
      <button type="button" className={arrow} aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>‹</button>
      <h2 className="text-lg font-bold" aria-live="polite">{monthLabel(month)}</h2>
      <button type="button" className={arrow} aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))}>›</button>
    </div>
  )
}
