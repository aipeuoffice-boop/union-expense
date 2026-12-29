import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { supabase } from "../lib/supabase"
import { useAccounts } from "./data"
import { errText, inr, showDate } from "../lib/format"
import type { Entry } from "../lib/journal"

type Change = { id: number; action: "INSERT" | "UPDATE" | "DELETE"; old_row: Entry | null; new_row: Entry | null; changed_at: string }

export default function HistoryPage() {
  const { names } = useAccounts()
  const [limit, setLimit] = useState(100)
  const { data, error, isLoading } = useQuery({
    queryKey: ["history", limit],
    queryFn: async (): Promise<Change[] | "off"> => {
      const { data, error } = await supabase.from("journal_history").select("id,action,old_row,new_row,changed_at").order("id", { ascending: false }).limit(limit)
      if (error?.code === "PGRST205" || error?.code === "42P01") return "off" // table not created yet
      if (error) throw error
      return data as Change[]
    },
  })
  const who = (e: Entry) => (e.division_id && names.division.get(e.division_id)) || (e.category_id && names.category.get(e.category_id)) || "Entry"
  const show = (e: Entry, k: keyof Entry) => {
    const v = e[k]
    if (k === "ts") return showDate(String(v))
    if (k === "amount") return inr(Number(v))
    if (k === "kind") return v === "INCOMING" ? "Income" : "Expense"
    if (k === "division_id") return (v && names.division.get(String(v))) || "none"
    if (k === "category_id") return (v && names.category.get(String(v))) || "none"
    return String(v || "empty")
  }
  const LABELS: [keyof Entry, string][] = [["ts", "Date"], ["kind", "Type"], ["division_id", "Division"], ["category_id", "Category"], ["amount", "Amount"], ["notes", "Notes"]]
  function title(c: Change) {
    if (c.action === "INSERT") return "Added"
    if (c.action === "DELETE") return "Deleted"
    if (!c.old_row!.archived_at && c.new_row!.archived_at) return "Archived"
    if (c.old_row!.archived_at && !c.new_row!.archived_at) return "Restored"
    return "Edited"
  }
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="h1 mb-4">Change history</h1>
      {error && <p role="alert" className="text-red-700">Could not load: {errText(error)}</p>}
      {isLoading && <p>Loading…</p>}
      {data === "off" && <p className="card p-4">Change history isn't turned on yet.</p>}
      {Array.isArray(data) && data.length === 0 && <p className="card p-4">No changes yet. Everything added, edited, archived or deleted from now on will show here.</p>}
      {Array.isArray(data) && data.length > 0 && <ul className="grid gap-2">{data.map((c) => {
        const e = (c.new_row ?? c.old_row)!
        const diffs = c.action === "UPDATE" ? LABELS.filter(([k]) => (c.old_row![k] ?? "") !== (c.new_row![k] ?? "")) : []
        return (
          <li key={c.id} className="rounded-xl border border-slate-400 bg-white p-4">
            <div className="flex justify-between gap-3"><strong>{title(c)}: {who(e)}</strong><span className="shrink-0 text-sm text-slate-600">{new Date(c.changed_at).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}</span></div>
            <div>{showDate(e.ts)}, {inr(Number(e.amount))}</div>
            {diffs.map(([k, label]) => <div key={k} className="text-slate-700">{label}: {show(c.old_row!, k)} → <strong>{show(c.new_row!, k)}</strong></div>)}
          </li>
        )
      })}</ul>}
      {Array.isArray(data) && data.length === limit && <button type="button" className="btn btn-outline mt-3 min-h-12 w-full bg-white" onClick={() => setLimit(limit + 100)}>Show more</button>}
    </div>
  )
}
