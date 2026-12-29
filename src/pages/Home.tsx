import { useMemo } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { errText, inr, showDate, todayISO } from "../lib/format"
import { fetchCategories, fetchDivisions, fetchEntries, isActive, sums } from "../lib/journal"

export default function Home() {
  const { data: entries, error, isLoading } = useQuery({ queryKey: ["entries"], queryFn: fetchEntries })
  const { data: divisions } = useQuery({ queryKey: ["divisions-full"], queryFn: fetchDivisions })
  const { data: categories } = useQuery({ queryKey: ["categories-full"], queryFn: fetchCategories })

  const active = useMemo(() => (entries ?? []).filter(isActive), [entries])
  const month = todayISO().slice(0, 7)
  const all = sums(active)
  const thisMonth = sums(active.filter((e) => e.ts.startsWith(month)))
  const show = (n: number) => (entries ? inr(n) : isLoading ? "…" : "Not available")

  return (
    <div className="grid gap-5">
      <h1 className="sr-only">Home</h1>
      {error && <p role="alert" className="text-red-700">Could not load figures: {errText(error)}</p>}

      <section className="card p-5">
        <div className="text-gray-700">Balance</div>
        <div className="text-4xl font-bold tabular-nums">{show(all.net)}</div>
        <div className="mt-4 grid grid-cols-2 gap-4 border-t pt-4">
          <div><div className="text-gray-700">Income this month</div><div className="text-xl font-semibold tabular-nums text-green-800">{show(thisMonth.income)}</div></div>
          <div><div className="text-gray-700">Expenses this month</div><div className="text-xl font-semibold tabular-nums text-red-800">{show(thisMonth.expense)}</div></div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link to="/journal" className="btn btn-primary min-h-14 text-lg">Add entry</Link>
        <Link to="/quota" className="btn btn-outline min-h-14 bg-white text-lg">Who has paid quota</Link>
        <Link to="/reports" className="btn btn-outline min-h-14 bg-white text-lg">Make a report</Link>
      </div>

      <section className="card p-4">
        <div className="flex items-center justify-between"><h2 className="h2">Latest entries</h2><Link to="/entries" className="py-2 underline">See all</Link></div>
        <ul className="divide-y">
          {active.slice(0, 5).map((e) => (
            <li key={e.id} className="flex justify-between gap-3 py-3">
              <span>{divisions?.find((d) => d.id === e.division_id)?.name.trim() ?? categories?.find((c) => c.id === e.category_id)?.name.trim() ?? "Entry"}
                <span className="block text-sm text-gray-600">{showDate(e.ts)}</span></span>
              <span className={`whitespace-nowrap font-semibold tabular-nums ${e.kind === "INCOMING" ? "text-green-800" : "text-red-800"}`}>{e.kind === "INCOMING" ? "+" : "−"}{inr(e.amount)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
