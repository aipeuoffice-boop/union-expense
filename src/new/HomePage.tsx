import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import MonthPicker from "./components/MonthPicker"
import { useAccounts } from "./data"
import { errText, inr, todayISO } from "../lib/format"
import { monthRange, period } from "../lib/book"

export default function HomePage() {
  const { entries, names, ready, error } = useAccounts()
  const [month, setMonth] = useState(todayISO().slice(0, 7))
  const p = useMemo(() => {
    const { from, to } = monthRange(month)
    return ready ? period(entries!, from, to, names) : null
  }, [entries, names, ready, month])
  const row = (label: string, n: number | undefined, style = "") => (
    <div className={`flex items-baseline justify-between gap-3 py-3 ${style}`}>
      <dt>{label}</dt><dd className="text-xl font-bold tabular-nums">{n === undefined ? "…" : inr(n)}</dd>
    </div>
  )
  return (
    <div className="mx-auto grid max-w-xl gap-5">
      <h1 className="sr-only">Home</h1>
      {error && <p role="alert" className="text-red-700">Could not load the accounts: {errText(error)}</p>}
      <section className="card p-4">
        <MonthPicker month={month} onChange={setMonth} />
        <dl className="mt-3 divide-y">
          {row("Opening balance", p?.opening)}
          {row("Income", p?.income, "text-green-800")}
          {row("Expense", p?.expense, "text-red-800")}
          {row("Closing balance", p?.closing, "-mx-4 -mb-4 rounded-b-xl2 bg-postal-ink px-4 text-white")}
        </dl>
      </section>
      <div className="grid gap-3">
        <Link to="/journal" className="btn btn-primary min-h-14 text-lg">Add entry</Link>
        <Link to="/book" className="btn btn-outline min-h-14 border-slate-400 bg-white text-lg">Open accounts book</Link>
        <Link to="/quota" className="btn btn-outline min-h-14 border-slate-400 bg-white text-lg">Who has paid quota</Link>
      </div>
    </div>
  )
}
