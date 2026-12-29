import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { fetchCategories, fetchDivisions, fetchEntries } from "../lib/journal"
import { namesOf } from "../lib/book"

/** Everything most screens need, loaded once and shared. */
export function useAccounts() {
  const e = useQuery({ queryKey: ["entries"], queryFn: fetchEntries })
  const d = useQuery({ queryKey: ["divisions-full"], queryFn: fetchDivisions })
  const c = useQuery({ queryKey: ["categories-full"], queryFn: fetchCategories })
  const names = useMemo(() => namesOf(d.data ?? [], c.data ?? []), [d.data, c.data])
  return {
    entries: e.data, divisions: d.data ?? [], categories: c.data ?? [], names,
    ready: !!(e.data && d.data && c.data), error: e.error ?? d.error ?? c.error,
  }
}
