import { useMemo, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import EntryForm from "./components/EntryForm"
import Modal from "./components/Modal"
import MonthPicker from "./components/MonthPicker"
import { useAccounts } from "./data"
import { useDrafts } from "./drafts"
import { errText, inr, showDate, todayISO } from "../lib/format"
import { monthLabel, monthRange, monthsOf, period, yearLabel, yearOf } from "../lib/book"
import { refreshJournal, saveBook, type Entry, type EntryInput, type Kind } from "../lib/journal"

type Field = "ts" | "division_id" | "category_id" | "amount"
const ORDER: Field[] = ["ts", "division_id", "category_id", "amount"]
const num = (n: number) => new Intl.NumberFormat("en-IN", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n)
const TODAY = todayISO()

export default function BookPage() {
  const qc = useQueryClient()
  const { entries, divisions, categories, names, ready, error } = useAccounts()
  const { drafts, count, canUndo, change, undo, clear } = useDrafts()
  const [month, setMonth] = useState(TODAY.slice(0, 7))
  const [cell, setCell] = useState<{ id: string; field: Field } | null>(null)
  const [open, setOpen] = useState<Entry | null>(null)
  const [adding, setAdding] = useState<Kind | null>(null)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const saved = useMemo(() => new Map(entries?.map((e) => [e.id, e])), [entries])
  // The book as it would look after saving.
  const working = useMemo(() => {
    const list = (entries ?? []).filter((e) => !(e.id in drafts))
    for (const d of Object.values(drafts)) if (d.row) list.push(d.row)
    return list
  }, [entries, drafts])
  const { from, to } = monthRange(month)
  const p = useMemo(() => period(working, from, to, names), [working, from, to, names])
  const removed = Object.values(drafts).filter((d) => d.orig && d.orig.ts >= from && d.orig.ts <= to && (!d.row || d.row.archived_at))
  const year = yearOf(month)
  const firstYear = entries?.length ? yearOf(entries[entries.length - 1].ts) : year
  const years = Array.from({ length: Math.max(yearOf(TODAY), year) - Math.min(firstYear, year) + 1 }, (_, i) => Math.min(firstYear, year) + i)

  const nameOf = (e: Entry) => ({
    division: (e.division_id && names.division.get(e.division_id)) || "",
    category: (e.category_id && names.category.get(e.category_id)) || "No category",
  })
  const put = (e: Entry, patch: Partial<Entry> | null) => {
    setMessage(null)
    change(e.id, saved.get(e.id) ?? drafts[e.id]?.orig, patch && { ...e, ...patch })
  }

  async function save() {
    setBusy(true)
    setMessage(null)
    try {
      await saveBook(Object.values(drafts))
      await qc.refetchQueries({ queryKey: ["entries"] })
      clear()
      setMessage({ text: `Saved ${count} ${count === 1 ? "change" : "changes"}.` })
    } catch (e) {
      setMessage({ text: `Not saved: ${errText(e)}`, bad: true })
    } finally {
      refreshJournal(qc)
      setBusy(false)
    }
  }
  async function addRow(v: EntryInput) {
    const owner = entries?.[0]?.owner_id
    const row = { ...v, id: crypto.randomUUID(), created_at: new Date().toISOString(), archived_at: null, person_id: null, group_id: null, ...(owner ? { owner_id: owner } : {}) } as Entry
    change(row.id, undefined, row)
    setAdding(null)
    if (!v.ts.startsWith(month)) setMonth(v.ts.slice(0, 7))
  }

  /** One Excel-like cell: shows text, becomes an input when clicked. */
  function editable(e: Entry, field: Field, text: string, right = false) {
    const active = cell?.id === e.id && cell.field === field
    const orig = drafts[e.id]?.orig
    const edited = orig && orig[field] !== e[field]
    if (!active) {
      return (
        <button type="button" onClick={() => setCell({ id: e.id, field })} title={edited ? "Edited, not saved" : undefined}
          aria-label={`Edit ${field === "ts" ? "date" : field === "division_id" ? "division" : field === "category_id" ? "category" : "amount"}: ${text || "empty"}`}
          className={`min-h-9 w-full whitespace-nowrap px-1.5 ${right ? "text-right font-semibold tabular-nums" : "text-left"} ${edited ? "bg-amber-200 outline outline-2 -outline-offset-2 outline-amber-700" : "hover:bg-blue-50"}`}>
          {text || "\u00a0"}
        </button>
      )
    }
    const commit = (raw: string) => {
      if (field === "amount") {
        const n = Math.round(Number(raw) * 100) / 100
        if (!(n > 0)) return setMessage({ text: "The amount must be more than 0. The old amount is kept.", bad: true })
        if (n !== e.amount) put(e, { amount: n })
      } else if (field === "ts") {
        if (raw && raw !== e.ts) put(e, { ts: raw })
      } else if ((raw || null) !== e[field] && (raw || field === "division_id")) put(e, { [field]: raw || null })
    }
    const props = {
      autoFocus: true, className: "h-9 w-full min-w-24 border-2 border-blue-700 bg-white px-1",
      onKeyDown: (k: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
        const el = k.currentTarget
        if (k.key === "Escape") { el.dataset.cancel = "1"; setCell(null) }
        else if (k.key === "Enter") { k.preventDefault(); el.blur() }
        else if (k.key === "Tab") {
          const next = ORDER[ORDER.indexOf(field) + (k.shiftKey ? -1 : 1)]
          if (next) { k.preventDefault(); commit(el.value); el.dataset.cancel = "1"; setCell({ id: e.id, field: next }) }
        }
      },
      onBlur: (b: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
        if (b.currentTarget.dataset.cancel) return
        commit(b.currentTarget.value)
        setCell(null)
      },
    }
    if (field === "ts") return <input type="date" aria-label="Date" defaultValue={e.ts} {...props} />
    if (field === "amount") return <input type="number" aria-label="Amount" inputMode="decimal" step="0.01" min="0" defaultValue={e.amount} {...props} />
    const options = field === "division_id" ? divisions : categories.filter((c) => c.kind === e.kind)
    return (
      <select aria-label={field === "division_id" ? "Division" : "Category"} defaultValue={e[field] ?? ""} {...props}>
        <option value="">{field === "division_id" ? "No division" : "Choose category"}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name.trim()}</option>)}
      </select>
    )
  }

  const td = "border-b border-r border-slate-300 p-0"
  const pad = `${td} whitespace-nowrap px-2 py-2`
  const gap = <td className="bg-slate-100 p-0"><div className="w-2" /></td>
  const blank = <><td className={td} /><td className={td} /><td className={td} /><td className={td} /></>

  if (error) return <p role="alert" className="text-red-700">Could not load the accounts: {errText(error)}</p>
  if (!ready) return <p>Loading the accounts book…</p>

  const saveBar = count > 0 && (
    <div className="sticky bottom-[3.75rem] z-20 my-4 rounded-xl border-2 border-amber-700 bg-amber-100 p-3 shadow-lg sm:bottom-3 sm:flex sm:items-center sm:justify-between sm:gap-4">
      <p><strong>{count} {count === 1 ? "change" : "changes"} not saved.</strong> The real book has not changed yet.</p>
      <div className="mt-2 flex gap-2 sm:mt-0">
        <button type="button" className="btn btn-outline min-h-12 flex-1 whitespace-nowrap border-amber-800 bg-white px-3" disabled={!canUndo || busy} onClick={undo}>Undo</button>
        <button type="button" className="btn btn-outline min-h-12 flex-1 whitespace-nowrap border-amber-800 bg-white px-3" disabled={busy} onClick={() => { if (confirm("Cancel all unsaved changes?")) clear() }}>Cancel all</button>
        <button type="button" className="btn btn-primary min-h-12 flex-1 whitespace-nowrap px-3" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </div>
  )

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="h1">Accounts book</h1>
        <select aria-label="Financial year" className="select !w-auto border-slate-400 bg-white" value={year} onChange={(e) => {
          const y = Number(e.target.value)
          setMonth(monthsOf(y)[monthsOf(year).indexOf(month)])
        }}>
          {years.map((y) => <option key={y} value={y}>Year {yearLabel(y)}</option>)}
        </select>
      </div>
      {message && <p role={message.bad ? "alert" : "status"} className={`mb-3 rounded-lg border p-3 ${message.bad ? "border-red-700 bg-red-50 text-red-800" : "border-green-700 bg-green-50"}`}>{message.text}</p>}

      {/* Phone: one list. Computer: two-sided cash book. */}
      <div className="md:hidden">
        <MonthPicker month={month} onChange={setMonth} />
        <div className="mt-3 overflow-hidden rounded-xl border border-slate-400 bg-white">
          <div className="flex justify-between bg-postal-ink px-3 py-3 font-semibold text-white"><span>Opening balance</span><span className="tabular-nums">{inr(p.opening)}</span></div>
          {[...p.openingEntries.map((entry) => ({ entry, balance: p.opening })), ...p.rows].map(({ entry: e, balance }) => {
            const n = nameOf(e), income = e.kind === "INCOMING"
            return (
              <button key={e.id} type="button" onClick={() => setOpen(e)}
                className={`flex w-full justify-between gap-3 border-b border-r-8 border-b-slate-300 px-3 py-3 text-left ${income ? "border-r-green-600" : "border-r-red-600"} ${e.id in drafts ? "bg-amber-100" : ""}`}>
                <span className="min-w-0">
                  <span className="block font-semibold">{n.division || n.category}</span>
                  <span className="block text-sm text-slate-600">{showDate(e.ts).slice(0, 5)}{n.division ? `, ${n.category}` : ""}{e.notes?.trim() ? `, ${e.notes.trim()}` : ""}</span>
                  {e.id in drafts && <span className="block text-sm font-semibold">{drafts[e.id].orig ? "Edited, not saved" : "New, not saved"}</span>}
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className={`block font-bold ${income ? "text-green-800" : "text-red-800"}`}>{income ? "+" : "−"} {num(e.amount)}</span>
                  <span className="block text-sm text-slate-600">Bal {num(balance)}</span>
                </span>
              </button>
            )
          })}
          {p.rows.length === 0 && <p className="px-3 py-4">No entries in {monthLabel(month)}.</p>}
          <div className="grid grid-cols-2 gap-2 border-t-2 border-postal-ink px-3 py-3 text-center font-semibold tabular-nums"><span className="text-green-800">Income {num(p.income)}</span><span className="text-red-800">Expense {num(p.expense)}</span></div>
          <div className="flex justify-between bg-postal-ink px-3 py-3 font-semibold text-white"><span>Closing balance</span><span className="tabular-nums">{inr(p.closing)}</span></div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-outline min-h-12 border-slate-400 bg-white" onClick={() => setAdding("INCOMING")}>Add income</button>
          <button type="button" className="btn btn-outline min-h-12 border-slate-400 bg-white" onClick={() => setAdding("OUTGOING")}>Add expense</button>
        </div>
      </div>

      <div className="hidden md:block">
        <h2 className="mb-2 text-lg font-bold">{monthLabel(month)}</h2>
        <div className="overflow-x-auto border border-slate-500 bg-white">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-slate-200"><th colSpan={4} className="p-2 text-green-900">INCOME (Receipts)</th><th className="w-2 bg-slate-100 p-0" /><th colSpan={4} className="p-2 text-red-900">EXPENSE (Payments)</th><th className="w-2 bg-slate-100 p-0" /><th colSpan={2} className="p-2 text-blue-900">BALANCE</th></tr>
              <tr className="bg-postal-red text-left text-white">
                {["Date", "Division", "Category", "Amount ₹", "", "Date", "Division", "Category", "Amount ₹", "", "Balance ₹", "Row"].map((h, i) => h ? <th key={i} className={`whitespace-nowrap p-2 ${h.includes("₹") ? "text-right" : ""}`}>{h}</th> : <th key={i} className="w-2 bg-slate-100 p-0" />)}
              </tr>
            </thead>
            <tbody>
              <tr className="bg-slate-200 font-semibold"><td className={pad}>{showDate(from)}</td><td className={pad} colSpan={2}>Opening balance b/f {p.openingEntries.map((e) => <button key={e.id} type="button" className="ml-2 underline" onClick={() => setOpen(e)}>Open entry</button>)}</td><td className={`${pad} text-right tabular-nums`}>{num(p.opening)}</td>{gap}{blank}{gap}<td className={`${pad} text-right tabular-nums`}>{num(p.opening)}</td><td className={td} /></tr>
              {p.rows.map(({ entry: e, balance }) => {
                const n = nameOf(e), income = e.kind === "INCOMING"
                const cells = <>
                  <td className={td}>{editable(e, "ts", showDate(e.ts))}</td>
                  <td className={td}>{editable(e, "division_id", n.division)}</td>
                  <td className={td}>{editable(e, "category_id", n.category)}{e.notes?.trim() && <div className="max-w-56 px-2 pb-1 text-xs text-slate-600">{e.notes}</div>}</td>
                  <td className={`${td} ${income ? "bg-green-100 text-green-900" : "bg-red-100 text-red-900"}`}>{editable(e, "amount", num(e.amount), true)}</td>
                </>
                return (
                  <tr key={e.id} className={drafts[e.id] && !drafts[e.id].orig ? "bg-amber-100" : ""}>
                    {income ? cells : blank}{gap}{income ? blank : cells}{gap}
                    <td className={`${pad} bg-blue-50 text-right tabular-nums`}>{num(balance)}</td>
                    <td className={`${td} whitespace-nowrap`}><button type="button" className="min-h-9 px-2 underline" onClick={() => setOpen(e)}>Open</button></td>
                  </tr>
                )
              })}
              <tr><td className={td} colSpan={4}><button type="button" className="min-h-10 w-full px-2 text-left underline" onClick={() => setAdding("INCOMING")}>+ Add income</button></td>{gap}<td className={td} colSpan={4}><button type="button" className="min-h-10 w-full px-2 text-left underline" onClick={() => setAdding("OUTGOING")}>+ Add expense</button></td>{gap}<td className={td} /><td className={td} /></tr>
              <tr className="bg-slate-200 font-semibold">{blank}{gap}<td className={pad}>{showDate(to)}</td><td className={pad} colSpan={2}>Closing balance c/d</td><td className={`${pad} text-right tabular-nums`}>{num(p.closing)}</td>{gap}<td className={`${pad} text-right tabular-nums`}>{num(p.closing)}</td><td className={td} /></tr>
              <tr className="bg-slate-200 font-bold [&>td]:border-t-2 [&>td]:border-t-postal-ink"><td className={pad} colSpan={3}>Total</td><td className={`${pad} text-right tabular-nums`}>{num(p.total)}</td>{gap}<td className={pad} colSpan={3}>Total</td><td className={`${pad} text-right tabular-nums`}>{num(p.total)}</td>{gap}<td className={td} /><td className={td} /></tr>
            </tbody>
          </table>
        </div>
        <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="Month">
          {monthsOf(year).map((m) => (
            <button key={m} type="button" aria-pressed={m === month} onClick={() => { setCell(null); setMonth(m) }}
              className={`min-h-11 min-w-14 rounded-b-lg border border-t-4 px-3 font-semibold ${m === month ? "border-postal-ink border-t-postal-red bg-postal-ink text-white" : "border-slate-400 bg-white"}`}>{monthLabel(m, "short").slice(0, 3)}</button>
          ))}
        </div>
      </div>

      {removed.length > 0 && (
        <div className="mt-4 rounded-lg border border-red-700 bg-red-50 p-3">
          <p className="font-semibold">Will be removed from the book when you save:</p>
          <ul>{removed.map((d) => <li key={d.orig!.id} className="flex items-center justify-between gap-3 py-1"><span>{showDate(d.orig!.ts)}, {nameOf(d.orig!).division || nameOf(d.orig!).category}, {inr(d.orig!.amount)} ({d.row ? "archive" : "delete"})</span><button type="button" className="min-h-11 px-2 underline" onClick={() => change(d.orig!.id, d.orig, d.orig!)}>Keep</button></li>)}</ul>
        </div>
      )}
      {saveBar}

      {adding && (
        <Modal title={adding === "INCOMING" ? "Add income" : "Add expense"} onClose={() => setAdding(null)}>
          <EntryForm defaults={{ kind: adding, ts: TODAY.startsWith(month) ? TODAY : from }} submitLabel="Add to book" onSave={addRow} />
        </Modal>
      )}
      {open && (
        <Modal title="Edit entry" onClose={() => setOpen(null)}>
          <EntryForm initial={open} submitLabel="Done" onSave={async (v) => { put(open, v); setOpen(null) }} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            {saved.has(open.id) && <button type="button" className="btn btn-outline min-h-12 border-slate-400" onClick={() => { put(open, { archived_at: new Date().toISOString() }); setOpen(null) }}>Archive</button>}
            <button type="button" className="btn btn-outline min-h-12 border-slate-400 text-red-800" onClick={() => { put(open, null); setOpen(null) }}>Delete</button>
          </div>
          <p className="mt-3 text-sm text-slate-600">Nothing changes in the real book until you press Save. Archived entries stop counting, but can be brought back.</p>
        </Modal>
      )}
    </div>
  )
}
