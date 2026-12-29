import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { errText, inr, showDate, todayISO } from "../lib/format"
import { fetchCategories, fetchDivisions, fetchEntries, isActive } from "../lib/journal"

/** Which divisions have a Circle Quota entry dated in the chosen month. */
export default function QuotaPage() {
  const [month, setMonth] = useState(todayISO().slice(0, 7))
  const entriesQ = useQuery({ queryKey: ["entries"], queryFn: fetchEntries })
  const divisionsQ = useQuery({ queryKey: ["divisions-full"], queryFn: fetchDivisions })
  const categoriesQ = useQuery({ queryKey: ["categories-full"], queryFn: fetchCategories })
  const error = entriesQ.error ?? divisionsQ.error ?? categoriesQ.error
  const ready = entriesQ.data && divisionsQ.data && categoriesQ.data

  const { paid, unpaid, total } = useMemo(() => {
    const quota = new Set((categoriesQ.data ?? []).filter((c) => c.kind === "INCOMING" && c.name.trim().toLowerCase() === "circle quota").map((c) => c.id))
    const byDiv = new Map<string, { amount: number; dates: string[] }>()
    for (const e of entriesQ.data ?? []) {
      if (!isActive(e) || !e.division_id || !e.category_id || !quota.has(e.category_id) || !e.ts.startsWith(month)) continue
      const cur = byDiv.get(e.division_id) ?? { amount: 0, dates: [] }
      cur.amount += e.amount
      cur.dates.push(e.ts)
      byDiv.set(e.division_id, cur)
    }
    const all = divisionsQ.data ?? []
    const paid = all.filter((d) => byDiv.has(d.id)).map((d) => ({ ...d, ...byDiv.get(d.id)! }))
    // Rows without a region are not real divisions (Delhi, CHQ, the bank).
    const unpaid = all.filter((d) => !byDiv.has(d.id) && d.area?.trim())
    return { paid, unpaid, total: paid.reduce((s, p) => s + p.amount, 0) }
  }, [entriesQ.data, divisionsQ.data, categoriesQ.data, month])

  return (
    <div>
      <h1 className="h1">Circle Quota</h1>
      <p className="mb-4 text-gray-700">Based on the date of each payment.</p>
      <label className="field-label" htmlFor="q-month">Month</label>
      <input id="q-month" type="month" className="input mb-4 max-w-xs bg-white text-lg" value={month} onChange={(e) => setMonth(e.target.value)} />
      {error && <p role="alert" className="text-red-700">Could not load: {errText(error)}</p>}
      {!ready && !error && <p>Loading…</p>}
      {ready && month && (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <section className="card p-4">
            <h2 className="h2">Not paid ({unpaid.length})</h2>
            <ul className="mt-2 divide-y">{unpaid.map((d) => <li key={d.id} className="py-3">{d.name.trim()}</li>)}</ul>
          </section>
          <section className="card p-4">
            <h2 className="h2">Paid ({paid.length}), {inr(total)}</h2>
            <ul className="mt-2 divide-y">
              {paid.map((d) => (
                <li key={d.id} className="flex justify-between gap-3 py-3">
                  <span>{d.name.trim()}<span className="block text-sm text-gray-600">{d.dates.map(showDate).join(", ")}</span></span>
                  <span className="font-semibold tabular-nums">{inr(d.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
