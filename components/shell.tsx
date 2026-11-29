"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth"
import {
  LayoutDashboard, Users, Settings, Calendar, Clock,
  LogOut, Menu, X, Mountain, Shield, Activity, WifiOff, Sun, Moon,
  RefreshCw, MoreHorizontal, Keyboard,
} from "lucide-react"
import { useState, useEffect, useCallback, type ReactNode } from "react"
import { SetupWizard } from "@/components/setup-wizard"
import { useTheme } from "@/components/theme"

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/accounts", label: "Accounts", icon: Users },
  { href: "/schedules", label: "Schedules", icon: Calendar },
  { href: "/community", label: "Community", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/history", label: "History", icon: Clock },
]

export function Shell({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth()
  const { mode, setMode } = useTheme()
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [jobCount, setJobCount] = useState(0)
  const [scheduleCount, setScheduleCount] = useState(0)
  const [accountCount, setAccountCount] = useState(0)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [showWizard, setShowWizard] = useState(false)
  const [apiOnline, setApiOnline] = useState<boolean | null>(null)

  const refreshJobs = useCallback(async () => {
    if (pathname === "/") return
    try {
      const [jr, sr, ar] = await Promise.all([
        fetch("/api/proxy/jobs"),
        fetch("/api/proxy/schedules"),
        fetch("/api/proxy/accounts"),
      ])
      if (jr.ok) setJobCount(((await jr.json()).jobs ?? []).length)
      if (sr.ok) setScheduleCount(((await sr.json()).schedules ?? []).length)
      if (ar.ok) setAccountCount(((await ar.json()).accounts ?? []).length)
    } catch {}
  }, [pathname])

  useEffect(() => {
    const onCounts = (e: Event) => {
      const d = (e as CustomEvent).detail
      setJobCount(d.jobs); setScheduleCount(d.schedules); setAccountCount(d.accounts)
    }
    window.addEventListener("summit:counts", onCounts)
    return () => window.removeEventListener("summit:counts", onCounts)
  }, [])

  useEffect(() => {
    if (user) {
      refreshJobs()
      const id = setInterval(refreshJobs, 120000)
      return () => clearInterval(id)
    }
  }, [user, refreshJobs])

  useEffect(() => {
    if (!user) return
    try {
      if (!localStorage.getItem(`summit-setup-${user.id}`)) setShowWizard(true)
    } catch {}
  }, [user])

  useEffect(() => {
    if (!loading && !user) router.replace("/login")
  }, [loading, user, router])

  useEffect(() => {
    if (!user) return
    const check = () => fetch("/api/health").then(r => setApiOnline(r.ok)).catch(() => setApiOnline(false))
    check()
    const id = setInterval(check, 60000)
    return () => clearInterval(id)
  }, [user])

  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, "")
    document.title = jobCount > 0 ? `(${jobCount}) ${base}` : base
  }, [jobCount, pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (showShortcuts) setShowShortcuts(false); else if (open) setOpen(false) }
      const tag = (e.target as HTMLElement).tagName
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return
      if (e.key === "r" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        window.dispatchEvent(new CustomEvent("summit:refresh"))
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey) {
        const searchInput = document.querySelector<HTMLInputElement>('input[placeholder*="Search"]')
        if (searchInput) { e.preventDefault(); searchInput.focus() }
      }
      const num = parseInt(e.key)
      if (num >= 1 && num <= NAV.length && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        router.push(NAV[num - 1].href)
      }
      if (e.key === "?" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        setShowShortcuts(s => !s)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, showShortcuts])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-stone-950 text-stone-400">
        <Mountain className="mr-2 h-5 w-5 animate-pulse text-amber-500" />
        Loading…
      </div>
    )
  }

  if (!user) return null

  if (showWizard) {
    return <SetupWizard userId={user.id} onComplete={() => { setShowWizard(false); refreshJobs() }} />
  }

  const nav = user.role === "admin"
    ? [...NAV, { href: "/admin", label: "Admin", icon: Shield }]
    : NAV

  return (
    <div className="flex h-screen bg-stone-950 text-stone-100">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-amber-500 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-stone-950">
        Skip to content
      </a>
      {open && (
        <div className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm md:hidden" onClick={() => setOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-stone-800/60 bg-stone-950/80 backdrop-blur-xl transition-transform md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-stone-800/60 px-5">
          <Mountain className="h-5 w-5 text-amber-500" />
          <span className="text-lg font-bold bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">
            Summit
          </span>
          {user.role === "admin" && (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
              admin
            </span>
          )}
          <button className="ml-auto md:hidden" onClick={() => setOpen(false)} aria-label="Close sidebar">
            <X className="h-5 w-5 text-stone-400" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 p-3" aria-label="Main">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = pathname === href
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-gradient-to-r from-amber-500/15 to-orange-500/10 text-amber-100 shadow-sm shadow-amber-500/5"
                    : "text-stone-400 hover:bg-stone-900 hover:text-stone-200"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-amber-500" : ""}`} />
                {label}
                {href === "/" && jobCount > 0 && (
                  <span className="ml-auto rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-400">
                    {jobCount}
                  </span>
                )}
                {href === "/accounts" && accountCount > 0 && (
                  <span className="ml-auto text-[10px] text-stone-600">{accountCount}</span>
                )}
                {href === "/schedules" && scheduleCount > 0 && (
                  <span className="ml-auto text-[10px] text-stone-600">{scheduleCount}</span>
                )}
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-stone-800/60 p-3">
          <div className="mb-2 flex items-center gap-2 px-3">
            <span className="truncate text-xs text-stone-500">{user.username}</span>
            <button onClick={() => setShowShortcuts(true)} title="Keyboard shortcuts (?)"
              className="ml-auto p-1 rounded-lg text-stone-600 hover:text-amber-400 transition-colors">
              <Keyboard className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => setMode(mode === "dark" ? "light" : "dark")}
              title={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="p-1 rounded-lg text-stone-500 hover:text-amber-400 transition-colors">
              {mode === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            {apiOnline !== null && (
              <span title={apiOnline ? "Connected" : "Connection lost"} className={`h-2 w-2 shrink-0 rounded-full transition-colors ${apiOnline ? "bg-emerald-500 animate-pulse-dot" : "bg-red-500 animate-pulse"}`} />
            )}
          </div>
          <button
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-stone-400 hover:bg-stone-900 hover:text-stone-200 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center gap-3 border-b border-stone-800/60 px-4 md:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open sidebar">
            <Menu className="h-5 w-5 text-stone-400" />
          </button>
          <Mountain className="h-4 w-4 text-amber-500" />
          <span className="font-bold bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">
            Summit
          </span>
          <button onClick={() => window.dispatchEvent(new CustomEvent("summit:refresh"))} aria-label="Refresh" className="ml-auto p-2 text-stone-500 hover:text-amber-400 active:rotate-180 transition-all">
            <RefreshCw className="h-4 w-4" />
          </button>
        </header>
        {apiOnline === false && (
          <div className="flex items-center justify-center gap-2 bg-red-500/10 px-4 py-2 text-xs text-red-400 border-b border-red-500/20">
            <WifiOff className="h-3.5 w-3.5" />
            Connection lost — retrying…
          </div>
        )}
        <main id="main" className="flex-1 overflow-y-auto p-5 pb-20 md:p-8 md:pb-8"><div className="animate-page">{children}</div></main>
      </div>

      {/* Mobile bottom nav */}
      {(() => {
        const morePaths = ["/community", "/settings", "/admin", "/plans"]
        const moreActive = morePaths.includes(pathname)
        return (
          <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-stone-800/60 bg-stone-950/95 backdrop-blur-xl md:hidden" aria-label="Mobile">
            {[
              { href: "/", label: "Home", icon: LayoutDashboard },
              { href: "/accounts", label: "Accounts", icon: Users },
              { href: "/schedules", label: "Schedules", icon: Calendar },
              { href: "/history", label: "History", icon: Clock },
            ].map(({ href, label, icon: Icon }) => {
              const active = pathname === href
              return (
                <Link key={href} href={href} className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors ${
                  active ? "text-amber-400" : "text-stone-500"
                }`}>
                  {active && <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-6 rounded-full bg-amber-400" />}
                  <Icon className="h-5 w-5" />
                  {label}
                </Link>
              )
            })}
            <button onClick={() => setOpen(true)} className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors ${
              moreActive ? "text-amber-400" : "text-stone-500"
            }`}>
              {moreActive && <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-6 rounded-full bg-amber-400" />}
              <MoreHorizontal className="h-5 w-5" />
              More
            </button>
          </nav>
        )
      })()}

      {showShortcuts && (
        <>
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={() => setShowShortcuts(false)} />
          <div className="fixed left-1/2 top-1/2 z-50 w-80 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-stone-800 bg-stone-900 p-6 shadow-2xl">
            <h3 className="mb-4 text-sm font-bold text-stone-200">Keyboard Shortcuts</h3>
            <div className="space-y-2">
              {[
                ["R", "Refresh data"],
                ["/", "Focus search"],
                ["1-6", "Navigate pages"],
                ["?", "Toggle this help"],
                ["Esc", "Close sidebar / modal"],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between text-sm">
                  <span className="text-stone-400">{desc}</span>
                  <kbd className="rounded-md border border-stone-700 bg-stone-800 px-2 py-0.5 font-mono text-xs text-stone-300">{key}</kbd>
                </div>
              ))}
            </div>
            <button onClick={() => setShowShortcuts(false)} className="mt-4 w-full rounded-lg bg-stone-800 py-2 text-xs text-stone-400 hover:text-stone-200 transition-colors">
              Close
            </button>
          </div>
        </>
      )}
    </div>
  )
}
