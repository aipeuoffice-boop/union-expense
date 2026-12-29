import { useEffect, useMemo, useState } from "react"
import MonthPicker from "./components/MonthPicker"
import { useAccounts } from "./data"
import { useDrafts } from "./drafts"
import { errText, inr, todayISO } from "../lib/format"
import { byCategory, monthLabel, monthRange, monthsOf, namesOf, period, yearLabel, yearOf, yearRange } from "../lib/book"

export default function ReportsPage() {
  const { entries, names, ready, error } = useAccounts()
  const { count } = useDrafts()
  const thisMonth = todayISO().slice(0, 7)
  const [type, setType] = useState<"month" | "year">("month")
  const [month, setMonth] = useState(thisMonth)
  const [year, setYear] = useState(yearOf(thisMonth))
  const [preview, setPreview] = useState<string | null>(null)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const range = type === "month" ? monthRange(month) : yearRange(year)
  const p = useMemo(() => (ready ? period(entries!, range.from, range.to, names) : null), [entries, names, ready, range.from, range.to])
  const title = type === "month" ? `Cash book, ${monthLabel(month)}` : `Receipts and payments, year ${yearLabel(year)}`
  const file = `${type === "month" ? `cash-book-${month}` : `year-report-${yearLabel(year)}`}.pdf`
  const cats = useMemo(() => (p && type === "year" ? byCategory(p, names) : null), [p, type, names])
  const months = useMemo(() => (ready && type === "year" ? monthsOf(year).filter((m) => m <= thisMonth).map((m) => {
    const { from, to } = monthRange(m)
    return { m, ...period(entries!, from, to, names) }
  }) : []), [entries, names, ready, type, year, thisMonth])
  const firstYear = entries?.length ? yearOf(entries[entries.length - 1].ts) : year
  const years = Array.from({ length: yearOf(thisMonth) - firstYear + 1 }, (_, i) => firstYear + i)

  // A preview only matches the figures it was made from.
  useEffect(() => setPreview(null), [p])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  async function run(fn: () => Promise<string | void>) {
    setBusy(true)
    setMessage(null)
    try { const text = await fn(); if (text) setMessage({ text }) }
    catch (e) { setMessage({ text: `That didn't work: ${errText(e)}`, bad: true }) }
    finally { setBusy(false) }
  }
  async function pdf() {
    const m = await import("../lib/pdf")
    return type === "month" ? m.cashBookPdf(p!, names, title) : m.yearPdf(p!, names, title)
  }
  async function share() {
    const f = new File([(await pdf()).output("blob")], file, { type: "application/pdf" })
    if (!navigator.canShare?.({ files: [f] })) { (await pdf()).save(file); return "Sharing isn't available on this device, so the PDF was downloaded." }
    try { await navigator.share({ files: [f], title }) } catch (e) { if ((e as Error).name !== "AbortError") throw e }
  }

  const tab = (on: boolean) => `min-h-12 rounded-lg border font-semibold ${on ? "border-postal-ink bg-postal-ink text-white" : "border-slate-400 bg-white"}`
  const line = (label: string, n: number, style = "") => <div className={`flex justify-between gap-3 py-2 ${style}`}><span>{label}</span><span className="tabular-nums">{inr(n)}</span></div>
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <h1 className="h1">Reports</h1>
      {error && <p role="alert" className="text-red-700">Could not load the accounts: {errText(error)}</p>}
      {count > 0 && <p className="rounded-lg border border-amber-700 bg-amber-100 p-3">You have unsaved changes in the accounts book. Reports show only what is saved.</p>}
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Report type">
        <button type="button" aria-pressed={type === "month"} className={tab(type === "month")} onClick={() => setType("month")}>Month</button>
        <button type="button" aria-pressed={type === "year"} className={tab(type === "year")} onClick={() => setType("year")}>Year-end</button>
      </div>
      {type === "month" ? <MonthPicker month={month} onChange={setMonth} /> : (
        <select aria-label="Financial year" className="select border-slate-400 bg-white text-lg" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>April {y} to March {y + 1}</option>)}
        </select>
      )}
      {p && (
        <section className="card divide-y p-4 text-lg">
          {line("Opening balance", p.opening)}{line("Income", p.income, "text-green-800")}{line("Expense", p.expense, "text-red-800")}{line("Closing balance", p.closing, "font-bold")}
        </section>
      )}
      <div className="grid gap-2 sm:grid-cols-3">
        <button type="button" className="btn btn-primary min-h-12" disabled={!p || busy} onClick={() => run(async () => setPreview(URL.createObjectURL((await pdf()).output("blob"))))}>View report</button>
        <button type="button" className="btn btn-outline min-h-12 border-slate-400 bg-white" disabled={!p || busy} onClick={() => run(share)}>Share PDF</button>
        <button type="button" className="btn btn-outline min-h-12 border-slate-400 bg-white" disabled={!p || busy} onClick={() => run(async () => void (await pdf()).save(file))}>Download PDF</button>
      </div>
      {message && <p role={message.bad ? "alert" : "status"} className={message.bad ? "text-red-700" : ""}>{message.text}</p>}
      {preview && (
        <section className="card p-3">
          <div className="mb-2 flex justify-end gap-2"><button type="button" className="btn btn-outline min-h-11" onClick={() => window.open(preview)}>Full screen</button><button type="button" className="btn btn-outline min-h-11" onClick={() => setPreview(null)}>Close</button></div>
          <iframe title="Report preview" src={preview} className="h-[70vh] w-full border" />
        </section>
      )}
      {cats && (
        <>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {([["Income by category", cats.income], ["Expense by category", cats.expense]] as const).map(([h, list]) => (
              <section key={h} className="card p-4"><h2 className="h2">{h}</h2><div className="divide-y">{list.length ? list.map((c) => <div key={c.name}>{line(c.name, c.amount)}</div>) : <p className="py-2">Nothing recorded.</p>}</div></section>
            ))}
          </div>
          <section className="card overflow-x-auto p-4">
            <h2 className="h2 mb-2">Month by month</h2>
            <table className="w-full text-right tabular-nums">
              <thead><tr className="border-b-2">{["Month", "Opening", "Income", "Expense", "Closing"].map((h, i) => <th key={h} className={`p-2 ${i ? "" : "text-left"}`}>{h}</th>)}</tr></thead>
              <tbody>{months.map((x) => <tr key={x.m} className="border-b"><th className="whitespace-nowrap p-2 text-left font-medium">{monthLabel(x.m, "short")}</th>{[x.opening, x.income, x.expense, x.closing].map((n, i) => <td key={i} className="whitespace-nowrap p-2">{inr(n)}</td>)}</tr>)}</tbody>
            </table>
          </section>
        </>
      )}
      <section className="card p-4">
        <h2 className="h2">Backup</h2>
        <p className="mb-3">Downloads every entry, monthly balances, divisions and categories as one Excel file. Keep a copy somewhere safe each month.</p>
        <button type="button" className="btn btn-outline min-h-12 w-full border-slate-400 bg-white sm:w-auto" disabled={busy} onClick={() => run(async () => {
          const n = await (await import("../lib/backup")).downloadBackup(namesOf)
          return `Backup downloaded with ${n} entries.`
        })}>Download Excel backup</button>
      </section>
    </div>
  )
}
