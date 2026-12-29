import { supabase } from "./supabase"
import { monthLabel, monthRange, monthsOf, period, yearLabel, yearOf, type Names } from "./book"
import { fetchCategories, fetchDivisions, fetchEntries } from "./journal"
import { todayISO } from "./format"

type Cell = { value: string; type: typeof String; fontWeight?: "bold" } | { value: number; type: typeof Number; format: string } | null
const head = (...t: string[]): Cell[] => t.map((value) => ({ value, type: String, fontWeight: "bold" }))
const txt = (value?: string | null): Cell => (value ? { value, type: String } : null)
const num = (value?: number): Cell => (value === undefined ? null : { value, type: Number, format: "#,##0.00" })
const width = (...w: number[]) => w.map((x) => ({ width: x }))

/** Everything in the database, in one Excel workbook. */
export async function downloadBackup(namesOf: (d: Awaited<ReturnType<typeof fetchDivisions>>, c: Awaited<ReturnType<typeof fetchCategories>>) => Names) {
  const [entries, divisions, categories, people, groups] = await Promise.all([
    fetchEntries(), fetchDivisions(), fetchCategories(),
    supabase.from("persons").select("full_name").order("full_name"), supabase.from("groups").select("name").order("name"),
  ])
  if (people.error) throw people.error
  if (groups.error) throw groups.error
  const names = namesOf(divisions, categories)
  const dates = entries.map((e) => e.ts).sort()
  const years: number[] = []
  if (dates.length) for (let y = yearOf(dates[0]); y <= yearOf(dates[dates.length - 1]); y++) years.push(y)

  const { default: writeExcelFile } = await import("write-excel-file/browser")
  await writeExcelFile([
    {
      sheet: "Entries", stickyRowsCount: 1, columns: width(12, 10, 28, 30, 30, 14, 14, 12, 38),
      data: [head("Date", "Type", "Division", "Category", "Notes", "Income", "Expense", "Archived", "Entry ID"),
        ...[...entries].reverse().map((e) => [txt(e.ts), txt(e.kind === "INCOMING" ? "Income" : "Expense"), txt(names.division.get(e.division_id ?? "")), txt(names.category.get(e.category_id ?? "")), txt(e.notes),
          num(e.kind === "INCOMING" ? e.amount : undefined), num(e.kind === "OUTGOING" ? e.amount : undefined), txt(e.archived_at ? "Yes" : ""), txt(e.id)])],
    },
    {
      sheet: "Months", stickyRowsCount: 1, columns: width(12, 20, 16, 16, 16, 16),
      data: [head("Year", "Month", "Opening", "Income", "Expense", "Closing"),
        ...years.flatMap((y) => monthsOf(y).filter((m) => m <= todayISO().slice(0, 7)).map((m) => {
          const { from, to } = monthRange(m)
          const p = period(entries, from, to, names)
          return [txt(yearLabel(y)), txt(monthLabel(m)), num(p.opening), num(p.income), num(p.expense), num(p.closing)]
        }))],
    },
    { sheet: "Divisions", columns: width(32, 26), data: [head("Division", "Region"), ...divisions.map((d) => [txt(d.name), txt(d.area)])] },
    { sheet: "Categories", columns: width(34, 12), data: [head("Category", "Type"), ...categories.map((c) => [txt(c.name), txt(c.kind === "INCOMING" ? "Income" : "Expense")])] },
    { sheet: "People and groups", columns: width(30, 12), data: [head("Name", "Type"), ...(people.data ?? []).map((p) => [txt(p.full_name), txt("Person")]), ...(groups.data ?? []).map((g) => [txt(g.name), txt("Group")])] },
  ]).toFile(`union-accounts-backup-${todayISO()}.xlsx`)
  return entries.length
}
