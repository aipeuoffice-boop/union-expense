import { supabase } from "./supabase"
import type { QueryClient } from "@tanstack/react-query"

export type Kind = "INCOMING" | "OUTGOING"
export type Division = { id: string; name: string; area: string | null }
export type Category = { id: string; name: string; kind: Kind }
export type Entry = {
  id: string
  owner_id: string
  ts: string
  kind: Kind
  amount: number
  notes: string | null
  division_id: string | null
  category_id: string | null
  person_id: string | null
  group_id: string | null
  created_at: string
  archived_at?: string | null
}
export type EntryInput = Pick<Entry, "ts" | "kind" | "amount" | "notes" | "division_id" | "category_id">

/**
 * Archiving needs the journal.archived_at column. Until that migration has been
 * run the app still works, it just hides the archive controls.
 */
let archiveCheck: Promise<boolean> | null = null
export function archiveSupported(): Promise<boolean> {
  archiveCheck ??= (async () => {
    const { error } = await supabase.from("journal").select("archived_at").limit(1)
    if (!error) return true
    if (error.code === "42703") return false // undefined_column
    archiveCheck = null // network/auth problem: ask again next time
    throw error
  })()
  return archiveCheck
}

/** All entries, including archived ones. Pages past the API's 1000-row limit. */
export async function fetchEntries(): Promise<Entry[]> {
  const size = 1000
  const all: Entry[] = []
  for (let start = 0; ; start += size) {
    const { data, error } = await supabase
      .from("journal")
      .select("*")
      .order("ts", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(start, start + size - 1)
    if (error) throw error
    all.push(...((data ?? []) as Entry[]).map((r) => ({ ...r, amount: Number(r.amount) })))
    if (!data || data.length < size) return all
  }
}

export async function fetchDivisions(): Promise<Division[]> {
  const { data, error } = await supabase.from("divisions").select("id,name,area").order("name")
  if (error) throw error
  return data ?? []
}

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from("categories").select("id,name,kind").order("name")
  if (error) throw error
  return (data ?? []) as Category[]
}

/** Update/delete return the changed row, so "0 rows changed" is reported as a failure, not a success. */
function mustChange(res: { data: unknown[] | null; error: unknown }) {
  if (res.error) throw res.error
  if (!res.data?.length) throw new Error("Nothing was changed. Please refresh and try again.")
}

export async function insertEntry(v: EntryInput) {
  const { error } = await supabase.from("journal").insert([v])
  if (error) throw error
}
export async function updateEntry(id: string, v: EntryInput) {
  mustChange(await supabase.from("journal").update(v).eq("id", id).select("id"))
}
export async function setArchived(id: string, archived: boolean) {
  mustChange(
    await supabase
      .from("journal")
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq("id", id)
      .select("id")
  )
}
export async function deleteEntry(id: string) {
  mustChange(await supabase.from("journal").delete().eq("id", id).select("id"))
}
/** Puts back a row that was just deleted, exactly as it was. */
export async function restoreDeleted(row: Entry) {
  const { error } = await supabase.from("journal").insert([row])
  if (error) throw error
}

export const isActive = (e: Entry) => !e.archived_at

export function sums(rows: Entry[]) {
  let income = 0
  let expense = 0
  for (const r of rows) {
    if (r.kind === "INCOMING") income += r.amount
    else expense += r.amount
  }
  return { income, expense, net: income - expense }
}

/** Every screen that shows journal figures must reload after a change. */
export function refreshJournal(qc: QueryClient) {
  for (const key of ["entries", "report", "stats-rows"]) qc.invalidateQueries({ queryKey: [key] })
}
