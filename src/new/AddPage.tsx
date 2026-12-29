import { useState } from "react"
import { Link } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import EntryForm from "./components/EntryForm"
import { inr, showDate } from "../lib/format"
import { insertEntry, refreshJournal, type EntryInput } from "../lib/journal"

export default function JournalPage() {
  const qc = useQueryClient()
  const [saved, setSaved] = useState<EntryInput | null>(null)

  async function save(v: EntryInput) {
    setSaved(null)
    await insertEntry(v)
    refreshJournal(qc)
    setSaved(v)
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="h1 mb-4">Add entry</h1>
      {saved && (
        <p role="status" className="mb-4 rounded-lg border border-green-700 bg-green-50 p-3">
          Saved: {saved.kind === "INCOMING" ? "income" : "expense"} of {inr(saved.amount)} on {showDate(saved.ts)}.{" "}
          <Link className="underline" to="/book">See the accounts book</Link>
        </p>
      )}
      <div className="card p-4"><EntryForm submitLabel="Save entry" onSave={save} /></div>
    </div>
  )
}
