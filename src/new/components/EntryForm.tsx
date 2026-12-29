import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { errText, inr, showDate, todayISO } from "../../lib/format"
import { fetchCategories, fetchDivisions, fetchEntries, isActive, type Entry, type EntryInput, type Kind } from "../../lib/journal"

/** Used for both adding and editing, so both follow the same rules. */
export default function EntryForm({ initial, defaults, submitLabel, onSave }: {
  initial?: Entry
  defaults?: { kind: Kind; ts: string }
  submitLabel: string
  onSave: (v: EntryInput) => Promise<void>
}) {
  const { data: divisions } = useQuery({ queryKey: ["divisions-full"], queryFn: fetchDivisions })
  const { data: categories } = useQuery({ queryKey: ["categories-full"], queryFn: fetchCategories })
  const { data: entries } = useQuery({ queryKey: ["entries"], queryFn: fetchEntries })

  const [kind, setKind] = useState<Kind>(initial?.kind ?? defaults?.kind ?? "INCOMING")
  const [ts, setTs] = useState(initial?.ts ?? defaults?.ts ?? todayISO())
  const [divisionId, setDivisionId] = useState(initial?.division_id ?? "")
  const [categoryId, setCategoryId] = useState(initial?.category_id ?? "")
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "")
  const [notes, setNotes] = useState(initial?.notes ?? "")
  const [error, setError] = useState<string | null>(null)
  const [duplicate, setDuplicate] = useState(false)
  const [busy, setBusy] = useState(false)

  // Most-used categories become one-tap buttons.
  const common = useMemo(() => {
    const count = new Map<string, number>()
    for (const e of entries ?? []) if (e.kind === kind && e.category_id) count.set(e.category_id, (count.get(e.category_id) ?? 0) + 1)
    return (categories ?? [])
      .filter((c) => c.kind === kind && count.has(c.id))
      .sort((a, b) => count.get(b.id)! - count.get(a.id)!)
      .slice(0, 4)
  }, [entries, categories, kind])

  function changed<T>(set: (v: T) => void) {
    return (v: T) => { set(v); setDuplicate(false); setError(null) }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const n = Number(amount)
    if (!ts) return setError("Please choose a date.")
    if (!categoryId) return setError("Please choose a category.")
    if (!Number.isFinite(n) || n <= 0) return setError("Please enter an amount more than 0.")
    const v: EntryInput = { ts, kind, amount: n, division_id: divisionId || null, category_id: categoryId, notes: notes.trim() || null }

    const same = (entries ?? []).some((x) =>
      isActive(x) && x.id !== initial?.id && x.ts === v.ts && x.kind === v.kind && x.amount === v.amount &&
      x.division_id === v.division_id && x.category_id === v.category_id)
    if (same && !duplicate) return setDuplicate(true)

    setBusy(true)
    try {
      await onSave(v)
      if (!initial) {
        // Keep date, type and category: several entries are usually added together.
        setDivisionId(""); setAmount(""); setNotes(""); setDuplicate(false)
      }
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Type">
        {(["INCOMING", "OUTGOING"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k}
            onClick={() => { if (k !== kind) { setKind(k); setCategoryId(""); setDuplicate(false) } }}
            className={`min-h-12 rounded-lg border text-lg font-semibold ${kind === k ? (k === "INCOMING" ? "bg-green-700 text-white" : "bg-postal-red text-white") : "bg-white"}`}>
            {k === "INCOMING" ? "Income" : "Expense"}
          </button>
        ))}
      </div>

      <div>
        <label className="field-label" htmlFor="f-category">Category</label>
        {common.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {common.map((c) => (
              <button key={c.id} type="button" aria-pressed={categoryId === c.id} onClick={() => changed(setCategoryId)(c.id)}
                className={`min-h-11 rounded-full border px-4 ${categoryId === c.id ? "border-postal-ink bg-postal-ink text-white" : "bg-white"}`}>
                {c.name.trim()}
              </button>
            ))}
          </div>
        )}
        <select id="f-category" className="select text-lg" value={categoryId} onChange={(e) => changed(setCategoryId)(e.target.value)}>
          <option value="">Choose category</option>
          {categories?.filter((c) => c.kind === kind).map((c) => <option key={c.id} value={c.id}>{c.name.trim()}</option>)}
        </select>
      </div>

      <div>
        <label className="field-label" htmlFor="f-division">Division</label>
        <select id="f-division" className="select text-lg" value={divisionId} onChange={(e) => changed(setDivisionId)(e.target.value)}>
          <option value="">No division</option>
          {divisions?.map((d) => <option key={d.id} value={d.id}>{d.name.trim()}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor="f-amount">Amount (₹)</label>
          <input id="f-amount" type="number" inputMode="decimal" min="0" step="0.01" className="input text-lg" value={amount} onChange={(e) => changed(setAmount)(e.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="f-date">Date</label>
          <input id="f-date" type="date" className="input text-lg" value={ts} onChange={(e) => changed(setTs)(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="f-notes">Notes (optional)</label>
        <input id="f-notes" className="input text-lg" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      {duplicate && (
        <p role="alert" className="rounded-lg border border-amber-500 bg-amber-50 p-3">
          An entry for {inr(Number(amount))} on {showDate(ts)} with the same division and category is already saved. Press the button again only if this is a second payment.
        </p>
      )}
      {error && <p role="alert" className="text-red-700">{error}</p>}

      <button type="submit" disabled={busy} className="btn btn-primary min-h-12 text-lg disabled:opacity-60">
        {busy ? "Saving…" : duplicate ? "Save anyway" : submitLabel}
      </button>
    </form>
  )
}
