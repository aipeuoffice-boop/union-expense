import { describe, expect, it } from "vitest"
import { byCategory, monthRange, monthsOf, namesOf, period, shiftMonth, yearOf } from "./book"
import { sameEntry, type Entry } from "./journal"
import { vi } from "vitest"
vi.mock("./supabase", () => ({ supabase: {} }))

const names = namesOf([], [
  { id: "ob", name: "OPENING BALANCE", kind: "INCOMING" },
  { id: "q", name: "Circle Quota", kind: "INCOMING" },
  { id: "p", name: "Postage", kind: "OUTGOING" },
])
let n = 0
const e = (ts: string, kind: Entry["kind"], amount: number, category_id: string, more: Partial<Entry> = {}): Entry =>
  ({ id: String(++n), owner_id: "o", ts, kind, amount, notes: null, division_id: null, category_id, person_id: null, group_id: null, created_at: "", archived_at: null, ...more })

describe("cash book", () => {
  const all = [
    e("2025-04-09", "INCOMING", 1000, "ob"),
    e("2025-04-05", "INCOMING", 76.1, "q"),
    e("2025-04-30", "OUTGOING", 20.2, "p"),
    e("2025-05-01", "INCOMING", 10, "q"),
    e("2025-05-02", "INCOMING", 999, "q", { archived_at: "2026-01-01" }),
  ]
  it("shows an opening balance entry as opening, not income", () => {
    const p = period(all, "2025-04-01", "2025-04-30", names)
    expect(p).toMatchObject({ opening: 1000, income: 76.1, expense: 20.2, closing: 1055.9 })
    expect(p.rows).toHaveLength(2)
  })
  it("both sides agree and next month opens where this one closed", () => {
    const a = period(all, "2025-04-01", "2025-04-30", names)
    const b = period(all, "2025-05-01", "2025-05-31", names)
    expect(a.total).toBe(Math.round((a.expense + a.closing) * 100) / 100)
    expect(b.opening).toBe(a.closing)
    expect(b.closing).toBe(1065.9)
  })
  it("totals by category", () => {
    expect(byCategory(period(all, "2025-04-01", "2026-03-31", names), names)).toEqual({ income: [{ name: "Circle Quota", amount: 86.1 }], expense: [{ name: "Postage", amount: 20.2 }] })
  })
})

describe("dates", () => {
  it("handles month ends and April-March years", () => {
    expect(monthRange("2028-02").to).toBe("2028-02-29")
    expect(shiftMonth("2026-01", -1)).toBe("2025-12")
    expect([yearOf("2026-03"), yearOf("2026-04")]).toEqual([2025, 2026])
    expect(monthsOf(2025)[11]).toBe("2026-03")
  })
})

it("spots an entry changed elsewhere", () => {
  const a = e("2025-04-05", "INCOMING", 5, "q")
  expect(sameEntry(a, { ...a })).toBe(true)
  expect(sameEntry(a, { ...a, amount: 6 })).toBe(false)
  expect(sameEntry(a, undefined)).toBe(false)
})
