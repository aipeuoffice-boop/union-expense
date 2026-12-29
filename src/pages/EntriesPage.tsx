import { useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import EntryForm from "../components/EntryForm"
import Modal from "../components/Modal"
import { errText, inr, showDate } from "../lib/format"
import {
  archiveSupported, deleteEntry, fetchCategories, fetchDivisions, fetchEntries, isActive, refreshJournal,
  restoreDeleted, setArchived, sums, updateEntry, type Entry, type EntryInput,
} from "../lib/journal"

const PAGE = 50
type Notice = { text: string; undo?: () => Promise<void>; bad?: boolean }

export default function EntriesPage() {
  const qc = useQueryClient()
  const { data: entries, isLoading, error } = useQuery({ queryKey: ["entries"], queryFn: fetchEntries })
  const { data: divisions } = useQuery({ queryKey: ["divisions-full"], queryFn: fetchDivisions })
  const { data: categories } = useQuery({ queryKey: ["categories-full"], queryFn: fetchCategories })
  const { data: canArchive } = useQuery({ queryKey: ["archive-supported"], queryFn: archiveSupported })

  const [tab, setTab] = useState<"active" | "archived">("active")
  const [text, setText] = useState("")
  const [kind, setKind] = useState("")
  const [divisionId, setDivisionId] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [shown, setShown] = useState(PAGE)
  const [editing, setEditing] = useState<Entry | null>(null)
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(false)

  const divName = useMemo(() => new Map(divisions?.map((d) => [d.id, d.name.trim()])), [divisions])
  const catName = useMemo(() => new Map(categories?.map((c) => [c.id, c.name.trim()])), [categories])
  const nameOf = (e: Entry) => ({
    division: (e.division_id && divName.get(e.division_id)) || "No division",
    category: (e.category_id && catName.get(e.category_id)) || "No category",
  })

  const rows = useMemo(() => {
    const q = text.trim().toLowerCase()
    return (entries ?? []).filter((e) => {
      if ((tab === "active") !== isActive(e)) return false
      if (kind && e.kind !== kind) return false
      if (divisionId && e.division_id !== divisionId) return false
      if (categoryId && e.category_id !== categoryId) return false
      if (from && e.ts < from) return false
      if (to && e.ts > to) return false
      if (!q) return true
      const hay = [divName.get(e.division_id ?? ""), catName.get(e.category_id ?? ""), e.notes, e.amount, showDate(e.ts)].join(" ").toLowerCase()
      return hay.includes(q)
    })
  }, [entries, tab, text, kind, divisionId, categoryId, from, to, divName, catName])
  const total = sums(rows)
  const filtered = !!(text || kind || divisionId || categoryId || from || to)

  async function run(action: () => Promise<void>, done: Notice) {
    setBusy(true)
    setNotice(null)
    try {
      await action()
      setNotice(done)
    } catch (e) {
      setNotice({ text: `Not done: ${errText(e)}`, bad: true })
    } finally {
      refreshJournal(qc)
      setBusy(false)
    }
  }

  async function saveEdit(v: EntryInput) {
    await updateEntry(editing!.id, v)
    refreshJournal(qc)
    setEditing(null)
    setNotice({ text: "Entry updated." })
  }
  function archive(e: Entry, on: boolean) {
    run(() => setArchived(e.id, on), {
      text: on ? "Entry archived. It no longer counts in the balance or reports." : "Entry restored.",
      undo: () => setArchived(e.id, !on),
    })
  }
  async function remove(e: Entry) {
    await run(() => deleteEntry(e.id), { text: "Entry deleted.", undo: () => restoreDeleted(e) })
    setDeleting(null)
  }

  const filter = <T,>(set: (v: T) => void) => (v: T) => { set(v); setShown(PAGE) }

  return (
    <div>
      <h1 className="h1 mb-4">All entries</h1>

      {canArchive && (
        <div className="mb-3 flex gap-2" role="group" aria-label="Show">
          {(["active", "archived"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => filter(setTab)(t)}
              className={`min-h-11 rounded-full border px-4 ${tab === t ? "border-postal-ink bg-postal-ink text-white" : "bg-white"}`}>
              {t === "active" ? "Current" : "Archived"}
            </button>
          ))}
        </div>
      )}

      <div className="card mb-4 grid gap-3 p-4">
        <input type="search" aria-label="Search entries" className="input text-lg" placeholder="Search division, notes or amount" value={text} onChange={(e) => filter(setText)(e.target.value)} />
        <details>
          <summary className="min-h-11 cursor-pointer py-2 font-medium">More filters</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <div><label className="field-label" htmlFor="e-kind">Type</label>
              <select id="e-kind" className="select" value={kind} onChange={(e) => filter(setKind)(e.target.value)}>
                <option value="">Income and expenses</option><option value="INCOMING">Income</option><option value="OUTGOING">Expenses</option>
              </select></div>
            <div><label className="field-label" htmlFor="e-div">Division</label>
              <select id="e-div" className="select" value={divisionId} onChange={(e) => filter(setDivisionId)(e.target.value)}>
                <option value="">All divisions</option>{divisions?.map((d) => <option key={d.id} value={d.id}>{d.name.trim()}</option>)}
              </select></div>
            <div><label className="field-label" htmlFor="e-cat">Category</label>
              <select id="e-cat" className="select" value={categoryId} onChange={(e) => filter(setCategoryId)(e.target.value)}>
                <option value="">All categories</option>{categories?.map((c) => <option key={c.id} value={c.id}>{c.name.trim()} ({c.kind === "INCOMING" ? "income" : "expense"})</option>)}
              </select></div>
            <div><label className="field-label" htmlFor="e-from">From</label><input id="e-from" type="date" className="input" value={from} onChange={(e) => filter(setFrom)(e.target.value)} /></div>
            <div><label className="field-label" htmlFor="e-to">To</label><input id="e-to" type="date" className="input" value={to} onChange={(e) => filter(setTo)(e.target.value)} /></div>
          </div>
        </details>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 tabular-nums">
          <span>{rows.length} {rows.length === 1 ? "entry" : "entries"}</span>
          <span className="text-green-800">Income {inr(total.income)}</span>
          <span className="text-red-800">Expenses {inr(total.expense)}</span>
          {filtered && (
            <button type="button" className="min-h-11 underline" onClick={() => { setText(""); setKind(""); setDivisionId(""); setCategoryId(""); setFrom(""); setTo(""); setShown(PAGE) }}>Clear filters</button>
          )}
        </div>
      </div>

      {isLoading && <p>Loading entries…</p>}
      {error && <p role="alert" className="text-red-700">Could not load entries: {errText(error)}</p>}
      {!isLoading && !error && rows.length === 0 && (
        <p className="card p-4">{filtered ? "No entries match. Try clearing the filters." : tab === "archived" ? "Nothing is archived." : "No entries yet."}</p>
      )}

      <ul className="grid gap-2">
        {rows.slice(0, shown).map((e) => {
          const n = nameOf(e)
          return (
            <li key={e.id} className="rounded-xl border bg-white p-4 sm:flex sm:items-center sm:gap-4">
              <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold">{n.division}</div>
                  <div className="text-gray-700">{n.category}, {showDate(e.ts)}</div>
                  {e.notes?.trim() && <div className="break-words text-sm text-gray-600">{e.notes}</div>}
                </div>
                <div className={`whitespace-nowrap text-lg font-bold tabular-nums ${e.kind === "INCOMING" ? "text-green-800" : "text-red-800"}`}>
                  {e.kind === "INCOMING" ? "+" : "−"}{inr(e.amount)}
                </div>
              </div>
              <div className="mt-3 flex gap-2 sm:mt-0">
                {isActive(e) && <button type="button" className="btn btn-outline min-h-11 flex-1" disabled={busy} onClick={() => { setNotice(null); setEditing(e) }}>Edit</button>}
                {canArchive && <button type="button" className="btn btn-outline min-h-11 flex-1" disabled={busy} onClick={() => archive(e, isActive(e))}>{isActive(e) ? "Archive" : "Restore"}</button>}
                <button type="button" className="btn btn-outline min-h-11 flex-1 text-red-800" disabled={busy} onClick={() => { setNotice(null); setDeleting(e) }}>Delete</button>
              </div>
            </li>
          )
        })}
      </ul>
      {rows.length > shown && (
        <button type="button" className="btn btn-outline mt-4 min-h-12 w-full bg-white" onClick={() => setShown(shown + PAGE)}>Show more ({rows.length - shown} left)</button>
      )}

      {notice && (
        <div role={notice.bad ? "alert" : "status"} className={`fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-xl p-4 text-white shadow-2xl sm:bottom-6 ${notice.bad ? "bg-red-800" : "bg-postal-ink"}`}>
          <span>{notice.text}</span>
          <span className="flex gap-3">
            {notice.undo && <button type="button" className="min-h-11 font-bold underline" onClick={() => run(notice.undo!, { text: "Undone." })}>Undo</button>}
            <button type="button" className="min-h-11 underline" onClick={() => setNotice(null)}>Close</button>
          </span>
        </div>
      )}

      {editing && <Modal title="Edit entry" onClose={() => setEditing(null)}><EntryForm initial={editing} submitLabel="Save changes" onSave={saveEdit} /></Modal>}
      {deleting && (
        <Modal title="Delete this entry?" onClose={() => setDeleting(null)}>
          <p className="font-semibold">{nameOf(deleting).division}, {inr(deleting.amount)}</p>
          <p className="mb-3 text-gray-700">{nameOf(deleting).category}, {showDate(deleting.ts)}</p>
          <p className="mb-5">You can undo this only while the message stays on screen.{canArchive && isActive(deleting) ? " To hide an entry but keep a record of it, archive it instead." : ""}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" className="btn btn-outline min-h-12" onClick={() => setDeleting(null)}>Keep it</button>
            <button type="button" className="btn btn-primary min-h-12" disabled={busy} onClick={() => remove(deleting)}>Delete entry</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
