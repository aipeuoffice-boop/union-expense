import type { Category, Division, Entry } from "./journal"
import { toISODate } from "./format"

/** Money is added in paise so totals never pick up rounding errors. */
const paise = (n: number) => Math.round(n * 100)
export const signed = (e: Entry) => (e.kind === "INCOMING" ? e.amount : -e.amount)

export type Names = { division: Map<string, string>; category: Map<string, string>; openingIds: Set<string> }
export function namesOf(divisions: Division[], categories: Category[]): Names {
  return {
    division: new Map(divisions.map((d) => [d.id, d.name.trim()])),
    category: new Map(categories.map((c) => [c.id, c.name.trim().replace(/\s+/g, " ")])),
    openingIds: new Set(categories.filter((c) => c.name.trim().toLowerCase() === "opening balance").map((c) => c.id)),
  }
}

export type BookRow = { entry: Entry; balance: number }
export type Period = {
  from: string; to: string
  opening: number; income: number; expense: number; closing: number
  /** Both sides of the cash book add up to this. */
  total: number
  rows: BookRow[]
  /** Entries in the "Opening balance" category: shown as opening balance, not as income. */
  openingEntries: Entry[]
}

export function period(entries: Entry[], from: string, to: string, names: Names): Period {
  let open = 0, income = 0, expense = 0
  const inside: Entry[] = []
  const openingEntries: Entry[] = []
  for (const e of entries) {
    if (e.archived_at || e.ts > to) continue
    if (e.ts < from) open += paise(signed(e))
    else if (e.category_id && names.openingIds.has(e.category_id)) { open += paise(signed(e)); openingEntries.push(e) }
    else inside.push(e)
  }
  inside.sort((a, b) => a.ts.localeCompare(b.ts) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
  let run = open
  const rows = inside.map((entry) => {
    run += paise(signed(entry))
    if (entry.kind === "INCOMING") income += paise(entry.amount)
    else expense += paise(entry.amount)
    return { entry, balance: run / 100 }
  })
  return { from, to, opening: open / 100, income: income / 100, expense: expense / 100, closing: run / 100, total: (open + income) / 100, rows, openingEntries }
}

/** "2025-11" -> first and last day */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number)
  return { from: `${month}-01`, to: toISODate(new Date(y, m, 0)) }
}
export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number)
  return toISODate(new Date(y, m - 1 + by, 1)).slice(0, 7)
}
/** Financial year (April to March) that a month belongs to, named by its first year. */
export const yearOf = (month: string) => Number(month.slice(0, 4)) - (Number(month.slice(5, 7)) < 4 ? 1 : 0)
export const yearLabel = (y: number) => `${y}-${String(y + 1).slice(2)}`
export const yearRange = (y: number) => ({ from: `${y}-04-01`, to: `${y + 1}-03-31` })
export const monthsOf = (y: number) => Array.from({ length: 12 }, (_, i) => shiftMonth(`${y}-04`, i))
export function monthLabel(month: string, style: "short" | "long" = "long") {
  const [y, m] = month.split("-").map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", style === "short" ? { month: "short" } : { month: "long", year: "numeric" })
}

/** Income and expense totals by category, largest first. */
export function byCategory(p: Period, names: Names) {
  const add = (kind: Entry["kind"]) => {
    const m = new Map<string, number>()
    for (const { entry: e } of p.rows) if (e.kind === kind) {
      const n = (e.category_id && names.category.get(e.category_id)) || "No category"
      m.set(n, (m.get(n) ?? 0) + paise(e.amount))
    }
    return [...m].map(([name, v]) => ({ name, amount: v / 100 })).sort((a, b) => b.amount - a.amount)
  }
  return { income: add("INCOMING"), expense: add("OUTGOING") }
}
