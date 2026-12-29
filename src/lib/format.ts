export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n)

// Map stored kind values to friendly UI labels
export function kindLabel(kind: string | null | undefined) {
  if (!kind) return "—"
  if (kind === "INCOMING") return "Income"
  if (kind === "OUTGOING") return "Expenses"
  return String(kind)
}

/** Local calendar date as YYYY-MM-DD (toISOString() is UTC, which is "yesterday" in India before 5:30am). */
export function toISODate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
export const todayISO = () => toISODate(new Date())

/** 2025-10-14 -> 14/10/2025 */
export function showDate(iso: string) {
  const [y, m, d] = (iso || "").split("-")
  return y && m && d ? `${d}/${m}/${y}` : iso
}

export function errText(e: unknown) {
  if (e && typeof e === "object" && "message" in e) return String((e as { message?: unknown }).message)
  return String(e)
}
