import { createContext, useContext, useEffect, useMemo, useState } from "react"
import { sameEntry, type Entry } from "../lib/journal"

export type Draft = { orig?: Entry; row: Entry | null }
type Drafts = Record<string, Draft>
type Ctx = {
  drafts: Drafts
  count: number
  canUndo: boolean
  /** Set the new version of an entry (null = delete). `orig` is the saved version, if there is one. */
  change: (id: string, orig: Entry | undefined, row: Entry | null) => void
  undo: () => void
  clear: () => void
}
const DraftCtx = createContext<Ctx | null>(null)

/** Unsaved book changes. Kept above the pages, so moving around the app doesn't lose them. */
export function DraftProvider({ children }: { children: React.ReactNode }) {
  const [history, setHistory] = useState<Drafts[]>([{}])
  const drafts = history[history.length - 1]
  const count = Object.keys(drafts).length

  useEffect(() => {
    if (!count) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [count])

  const value = useMemo<Ctx>(() => ({
    drafts, count, canUndo: history.length > 1,
    change: (id, orig, row) => setHistory((h) => {
      const next = { ...h[h.length - 1] }
      // Changing something back, or deleting a row that was never saved, leaves nothing to save.
      if (orig ? row && sameEntry(orig, row) : !row) delete next[id]
      else next[id] = { orig, row }
      return [...h, next]
    }),
    undo: () => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h)),
    clear: () => setHistory([{}]),
  }), [drafts, count, history.length])
  return <DraftCtx.Provider value={value}>{children}</DraftCtx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDrafts() {
  const c = useContext(DraftCtx)
  if (!c) throw new Error("useDrafts needs DraftProvider")
  return c
}
