import { Routes, Route, Link, NavLink, Navigate, useLocation } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { useAuth } from "./auth"

import Login from "./pages/Login"
import BulkUploadPage from "./pages/BulkUploadPage"
import Home from "./pages/Home"
import DivisionsPage from "./pages/DivisionsPage"
import CategoriesPage from "./pages/CategoriesPage"
import JournalPage from "./pages/JournalPage"
import ReportsPage from "./pages/ReportsPage"
import ExportPage from "./pages/ExportPage"
import StatsPage from "./pages/StatsPage"
import EntriesPage from "./pages/EntriesPage"
import QuotaPage from "./pages/QuotaPage"

const mainNav = [
  { to: "/", label: "Home" },
  { to: "/journal", label: "Add" },
  { to: "/entries", label: "Entries" },
  { to: "/reports", label: "Reports" },
  { to: "/more", label: "More" },
]
const moreNav = [
  { to: "/quota", label: "Circle Quota: who has paid" },
  { to: "/stats", label: "Statistics" },
  { to: "/divisions", label: "Divisions" },
  { to: "/categories", label: "Categories" },
  { to: "/bulk-upload", label: "Bulk upload" },
]

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-sm text-gray-600">
        Checking session…
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  const { user, signOut } = useAuth()
  const { pathname } = useLocation()
  const queryClient = useQueryClient()

  async function leave() {
    await signOut()
    queryClient.clear()
  }

  return (
    <div className="min-h-screen bg-postal-sheet text-postal-ink">
      {/* Branded header */}
      <div className="bg-white border-b">
        <div className="container flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            {/* Simple color mark (can replace with logo image later) */}
            <div
              className="h-8 w-8 shrink-0 rounded-lg"
              style={{
                background:
                  "conic-gradient(from 220deg at 50% 50%, #FFCC00 0% 60%, #C01622 60% 100%)",
              }}
              aria-hidden
            />
            <div>
              <div className="font-bold text-postal-red">
                All India Postal Employees Union — Postman &amp; MTS
              </div>
              <div className="text-xs text-gray-600">
                Andhra Pradesh Circle • Srikalahasti
              </div>
            </div>
          </div>

          <div className="text-sm">
            {user ? (
              <button className="min-h-11 whitespace-nowrap px-2 underline" onClick={leave}>
                Sign out
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {user && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 bg-postal-red text-white sm:static">
          <ul className="container flex justify-between sm:justify-start sm:gap-2">
            {mainNav.map((it) => (
              <li key={it.to} className="flex-1 sm:flex-none">
                <NavLink to={it.to} end={it.to === "/"}
                  className={({ isActive }) => `flex min-h-14 items-center justify-center px-2 text-center sm:min-h-12 sm:px-4 ${isActive ? "bg-black/25 font-bold" : ""}`}>
                  {it.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* Routes */}
      <div className="container pb-24 pt-5 sm:pb-8">
        {user && pathname === "/more" && <h1 className="h1 mb-4">More</h1>}
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            path="/bulk-upload"
            element={
              <Protected>
                <BulkUploadPage />
              </Protected>
            }
          />

          <Route
            path="/"
            element={
              <Protected>
                <Home />
              </Protected>
            }
          />
          <Route
            path="/journal"
            element={
              <Protected>
                <JournalPage />
              </Protected>
            }
          />
          <Route path="/entries" element={<Protected><EntriesPage /></Protected>} />
          <Route path="/quota" element={<Protected><QuotaPage /></Protected>} />
          <Route
            path="/more"
            element={
              <Protected>
                <ul className="grid gap-2">
                  {moreNav.map((it) => (
                    <li key={it.to}><Link to={it.to} className="block rounded-xl border bg-white p-4 text-lg font-medium">{it.label}</Link></li>
                  ))}
                </ul>
              </Protected>
            }
          />
          <Route
            path="/divisions"
            element={
              <Protected>
                <DivisionsPage />
              </Protected>
            }
          />
          <Route
            path="/categories"
            element={
              <Protected>
                <CategoriesPage />
              </Protected>
            }
          />
          <Route
            path="/reports"
            element={
              <Protected>
                <ReportsPage />
              </Protected>
            }
          />
          <Route
            path="/stats"
            element={
              <Protected>
                <StatsPage />
              </Protected>
            }
          />
          <Route
            path="/export"
            element={
              <Protected>
                <ExportPage />
              </Protected>
            }
          />

          <Route
            path="*"
            element={<Navigate to={user ? "/" : "/login"} replace />}
          />
        </Routes>
      </div>
    </div>
  )
}
