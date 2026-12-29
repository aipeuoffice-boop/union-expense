import { lazy, Suspense } from "react"
import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import logo from "../assets/aipeu-logo.png"
import { useAuth } from "../auth"
import { switchDesign } from "../design"
import Login from "../Login"
import AddPage from "./AddPage"
import { DraftProvider, useDrafts } from "./drafts"
import HomePage from "./HomePage"

const BookPage = lazy(() => import("./BookPage"))
const ReportsPage = lazy(() => import("./ReportsPage"))
const QuotaPage = lazy(() => import("./QuotaPage"))
const ListsPage = lazy(() => import("./ListsPage"))
const HistoryPage = lazy(() => import("./HistoryPage"))
const EntriesPage = lazy(() => import("./EntriesPage"))

const MAIN = [["/", "Home"], ["/book", "Book"], ["/journal", "Add"], ["/reports", "Reports"], ["/more", "More"]]
const MORE = [
  ["/quota", "Circle Quota", "Who has paid and who has not"],
  ["/search", "Search entries", "Find any entry, or restore an archived one"],
  ["/lists", "Names and lists", "Edit divisions, categories, people and groups"],
  ["/history", "Change history", "What was edited or deleted, and when"],
  ["/reports", "Backup", "Download everything as an Excel file"],
]

export default function App() {
  return <DraftProvider><Shell /></DraftProvider>
}

function Shell() {
  const { user, loading, signOut } = useAuth()
  const { count, clear } = useDrafts()
  const qc = useQueryClient()
  const { pathname } = useLocation()
  const okToLeave = () => !count || confirm("You have changes in the accounts book that are not saved. Leave without saving?")

  async function leave() {
    if (!okToLeave()) return
    clear()
    await signOut()
    qc.clear()
  }

  if (loading) return <p className="p-6">Checking sign-in…</p>
  if (!user) return <Login />
  return (
    <div className="min-h-screen bg-slate-100 text-postal-ink">
      <header className="border-b-4 border-postal-yellow bg-postal-red text-white">
        <div className="container flex items-center justify-between gap-3 py-2">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white"><img src={logo} alt="" className="h-10" /></span>
            <span className="leading-tight"><strong className="block text-lg">AIPEU Accounts</strong><span className="block text-sm">Postman &amp; MTS, Srikalahasti</span></span>
          </Link>
          <div className="flex shrink-0 flex-col items-end text-sm sm:flex-row sm:gap-4">
            <button type="button" className="min-h-9 underline sm:min-h-11" onClick={() => { if (okToLeave()) { clear(); setTimeout(() => switchDesign("old")) } }}>Old design</button>
            <button type="button" className="min-h-9 underline sm:min-h-11" onClick={leave}>Sign out</button>
          </div>
        </div>
      </header>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-300 bg-white pb-[env(safe-area-inset-bottom)] sm:static sm:border-b sm:border-t-0">
        <ul className="container flex">
          {MAIN.map(([to, label]) => (
            <li key={to} className="flex-1 sm:flex-none">
              <NavLink to={to} end={to === "/"} className={({ isActive }) => `flex min-h-14 items-center justify-center border-t-4 px-1 sm:min-h-12 sm:border-b-4 sm:border-t-0 sm:px-5 ${isActive ? "border-postal-red font-bold text-postal-red" : "border-transparent"}`}>
                {label}{to === "/book" && count > 0 && <span className="ml-1 rounded-full bg-amber-300 px-2 text-sm text-postal-ink" aria-label={`${count} not saved`}>{count}</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className={`${pathname === "/book" ? "mx-auto w-full max-w-[1500px] px-3 lg:px-5" : "container"} pb-24 pt-5 sm:pb-10`}>
        <Suspense fallback={<p>Loading…</p>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/book" element={<BookPage />} />
            <Route path="/journal" element={<AddPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/quota" element={<QuotaPage />} />
            <Route path="/search" element={<EntriesPage />} />
            <Route path="/lists" element={<ListsPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/more" element={
              <div className="mx-auto max-w-xl"><h1 className="h1 mb-4">More</h1><ul className="grid gap-2">{MORE.map(([to, t, d]) => <li key={t}><Link to={to} className="block rounded-xl border border-slate-400 bg-white p-4"><strong className="block text-lg">{t}</strong><span className="text-slate-600">{d}</span></Link></li>)}</ul></div>
            } />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  )
}
