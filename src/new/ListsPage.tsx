import { useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { supabase } from "../lib/supabase"
import { errText } from "../lib/format"
import { useAccounts } from "./data"

type Item = { id: string; name: string; extra: string | null }
type Values = { name: string; extra: string }
const TABS = {
  divisions: { label: "Divisions", one: "division", name: "name", extra: "area", extraLabel: "Region", ref: "division_id" },
  categories: { label: "Categories", one: "category", name: "name", extra: "kind", extraLabel: "Type", ref: "category_id" },
  persons: { label: "People", one: "person", name: "full_name", extra: "division_id", extraLabel: "Division", ref: "person_id" },
  groups: { label: "Groups", one: "group", name: "name", extra: "division_id", extraLabel: "Division", ref: "group_id" },
} as const
type Tab = keyof typeof TABS

export default function ListsPage() {
  const qc = useQueryClient()
  const { entries, divisions, names, ready } = useAccounts()
  const [tab, setTab] = useState<Tab>("divisions")
  const [editing, setEditing] = useState<string | null>(null) // item id, or "new"
  const [form, setForm] = useState<Values>({ name: "", extra: "" })
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const t = TABS[tab]

  const { data, error, isLoading } = useQuery({
    queryKey: ["list", tab],
    queryFn: async (): Promise<Item[]> => {
      const { data, error } = await supabase.from(tab).select("*").order(t.name)
      if (error) throw error
      return (data as Record<string, string | null>[]).map((r) => ({ id: r.id!, name: r[t.name] ?? "", extra: r[t.extra] }))
    },
  })
  const used = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of entries ?? []) { const id = e[t.ref]; if (id) m.set(id, (m.get(id) ?? 0) + 1) }
    return m
  }, [entries, t.ref])
  const regions = useMemo(() => [...new Set(divisions.map((d) => d.area?.trim()).filter(Boolean))] as string[], [divisions])
  const extraText = (i: Item) => tab === "categories" ? (i.extra === "INCOMING" ? "Income" : "Expense") : tab === "divisions" ? i.extra?.trim() ?? "" : names.division.get(i.extra ?? "") ?? ""

  function begin(item?: Item) {
    setMessage(null)
    setEditing(item?.id ?? "new")
    setForm({ name: item?.name.trim() ?? "", extra: item?.extra?.trim() ?? (tab === "categories" ? "INCOMING" : "") })
  }
  async function act(fn: () => PromiseLike<{ data: unknown[] | null; error: { message: string; code?: string } | null }>, done: string) {
    setBusy(true)
    setMessage(null)
    try {
      const { data, error } = await fn()
      if (error) throw error.code === "23505" ? new Error("That name is already in the list.") : error
      if (!data?.length) throw new Error("Nothing was changed. Please refresh and try again.")
      setEditing(null)
      setMessage({ text: done })
      await Promise.all([["list", tab], ["divisions-full"], ["categories-full"]].map((queryKey) => qc.invalidateQueries({ queryKey })))
    } catch (e) { setMessage({ text: `Not saved: ${errText(e)}`, bad: true }) }
    finally { setBusy(false) }
  }
  function save(e: React.FormEvent) {
    e.preventDefault()
    const name = form.name.trim().replace(/\s+/g, " ")
    if (!name) return setMessage({ text: "Please enter a name.", bad: true })
    const same = data?.find((i) => i.id !== editing && i.name.trim().toLowerCase() === name.toLowerCase() && (tab !== "categories" || i.extra === form.extra))
    if (same) return setMessage({ text: "That name is already in the list.", bad: true })
    const values = { [t.name]: name, [t.extra]: form.extra.trim() || null }
    if (editing === "new") act(() => supabase.from(tab).insert([values]).select("id"), `${name} added.`)
    else act(() => supabase.from(tab).update(values).eq("id", editing!).select("id"), `${name} saved.`)
  }

  const editor = (item?: Item) => {
    const locked = tab === "categories" && !!item && used.has(item.id)
    return (
      <form onSubmit={save} className="grid gap-3 bg-amber-100 p-4">
        <div><label className="field-label" htmlFor="l-name">Name</label><input id="l-name" autoFocus className="input border-amber-800 text-lg" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className="field-label" htmlFor="l-extra">{t.extraLabel}</label>
          {tab === "divisions" ? <><input id="l-extra" list="regions" className="input border-amber-800 text-lg" value={form.extra} onChange={(e) => setForm({ ...form, extra: e.target.value })} /><datalist id="regions">{regions.map((r) => <option key={r} value={r} />)}</datalist></> : (
            <select id="l-extra" className="select border-amber-800 bg-white text-lg" disabled={locked} value={form.extra} onChange={(e) => setForm({ ...form, extra: e.target.value })}>
              {tab === "categories" ? <><option value="INCOMING">Income</option><option value="OUTGOING">Expense</option></> : <><option value="">No division</option>{divisions.map((d) => <option key={d.id} value={d.id}>{d.name.trim()}</option>)}</>}
            </select>)}
          {locked && <p className="mt-1 text-sm">The type can't change because entries already use this category.</p>}
        </div>
        {item && used.has(item.id) && <p className="text-sm">The new name will also show on its {used.get(item.id)} old {used.get(item.id) === 1 ? "entry" : "entries"}.</p>}
        <div className="grid grid-cols-2 gap-2"><button type="button" className="btn btn-outline min-h-12 border-amber-800 bg-white" onClick={() => setEditing(null)}>Cancel</button><button type="submit" className="btn btn-primary min-h-12" disabled={busy}>Save</button></div>
      </form>
    )
  }
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="h1 mb-4">Names and lists</h1>
      <div className="mb-4 grid grid-cols-4 gap-1" role="group" aria-label="List">
        {(Object.keys(TABS) as Tab[]).map((k) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => { setTab(k); setEditing(null); setMessage(null) }} className={`min-h-12 rounded-lg border text-sm sm:text-base ${tab === k ? "border-postal-ink bg-postal-ink font-semibold text-white" : "border-slate-400 bg-white"}`}>{TABS[k].label}</button>)}
      </div>
      {message && <p role={message.bad ? "alert" : "status"} className={`mb-3 rounded-lg border p-3 ${message.bad ? "border-red-700 bg-red-50 text-red-800" : "border-green-700 bg-green-50"}`}>{message.text}</p>}
      {editing === "new" ? <div className="mb-4 overflow-hidden rounded-xl border border-amber-800">{editor()}</div> : <button type="button" className="btn btn-primary mb-4 min-h-12 w-full" onClick={() => begin()}>Add {t.one}</button>}
      {error && <p role="alert" className="text-red-700">Could not load: {errText(error)}</p>}
      {isLoading && <p>Loading…</p>}
      {data && <ul className="divide-y divide-slate-300 overflow-hidden rounded-xl border border-slate-400 bg-white">
        {data.length === 0 && <li className="p-4">Nothing here yet.</li>}
        {data.map((i) => (
          <li key={i.id}>{editing === i.id ? editor(i) : (
            <div className="flex items-center justify-between gap-2 p-3">
              <div className="min-w-0"><div className="font-semibold">{i.name.trim()}</div><div className="text-sm text-slate-600">{[extraText(i), used.has(i.id) ? `${used.get(i.id)} ${used.get(i.id) === 1 ? "entry" : "entries"}` : "not used"].filter(Boolean).join(", ")}</div></div>
              <div className="flex shrink-0 gap-2">
                <button type="button" className="btn btn-outline min-h-11 border-slate-400 px-3" onClick={() => begin(i)}>Edit</button>
                {ready && !used.has(i.id) && <button type="button" className="btn btn-outline min-h-11 border-slate-400 px-3 text-red-800" disabled={busy} onClick={() => { if (confirm(`Delete ${i.name.trim()}?`)) act(() => supabase.from(tab).delete().eq("id", i.id).select("id"), `${i.name.trim()} deleted.`) }}>Delete</button>}
              </div>
            </div>)}
          </li>
        ))}
      </ul>}
    </div>
  )
}
