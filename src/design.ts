export type Design = "old" | "new"
const KEY = "design"

/** Which design this device uses. The old one stays the default until people choose to switch. */
export function currentDesign(): Design {
  try { return localStorage.getItem(KEY) === "new" ? "new" : "old" } catch { return "old" }
}
export function switchDesign(to: Design) {
  try { localStorage.setItem(KEY, to) } catch { /* private browsing: nothing to remember */ }
  window.location.assign("/")
}
