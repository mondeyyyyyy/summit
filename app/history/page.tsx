"use client"

import { useEffect, useState, useCallback, useMemo } from "react"
import { useAuth } from "@/lib/auth"
import { Shell } from "@/components/shell"
import { api, PLATFORM_URLS, stripBrand } from "@/lib/api"
import type { HistoryEntry } from "@/lib/types"
import { Clock, Search } from "lucide-react"
import { timeAgo } from "@/lib/time"

export default function HistoryPage() {
  const { user } = useAuth()
  const [entries, setEntries] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [hoursSaved, setHoursSaved] = useState(0)
  const [days, setDays] = useState(7)
  const [search, setSearch] = useState("")
  const [platformFilter, setPlatformFilter] = useState("")
  const [viaFilter, setViaFilter] = useState("")

  const refresh = useCallback(async () => {
    if (!user) return
    try {
      const data = await api.history(days)
      setEntries(data.jobs ?? [])
      setHoursSaved(data.hours_saved_this_week ?? 0)
    } catch {} finally { setLoading(false) }
  }, [user, days])

  useEffect(() => { refresh() }, [refresh])

  const platforms = useMemo(() => [...new Set(entries.map(e => e.platform_name))], [entries])
  const vias = useMemo(() => [...new Set(entries.map(e => e.via === "api" || e.via === "discord" ? "manual" : e.via))], [entries])

  useEffect(() => {
    if (loading) return
    const params = new URLSearchParams(window.location.search)
    const p = params.get("platform")
    if (p && platforms.includes(p)) {
      setPlatformFilter(p)
      window.history.replaceState({}, "", "/history")
    }
  }, [loading, platforms])

  useEffect(() => {
    const h = () => refresh()
    window.addEventListener("summit:refresh", h)
    return () => window.removeEventListener("summit:refresh", h)
  }, [refresh])

  const filtered = useMemo(() => {
    let result = entries
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(e => e.task.toLowerCase().includes(q) || e.platform_name.toLowerCase().includes(q))
    }
    if (platformFilter) result = result.filter(e => e.platform_name === platformFilter)
    if (viaFilter) result = result.filter(e => viaFilter === "manual" ? e.via !== "schedule" && e.via !== "summit" : e.via === viaFilter)
    return result
  }, [entries, search, platformFilter, viaFilter])

  const [todayStr, setTodayStr] = useState("")
  const [yesterdayStr, setYesterdayStr] = useState("")
  useEffect(() => {
    const now = new Date()
    setTodayStr(now.toDateString())
    const y = new Date(now)
    y.setDate(y.getDate() - 1)
    setYesterdayStr(y.toDateString())
  }, [])

  const grouped = useMemo(() => {
    const groups: Record<string, HistoryEntry[]> = {}
    for (const e of filtered) {
      const d = new Date(e.at)
      const ds = d.toDateString()
      const label = ds === todayStr ? "Today"
        : ds === yesterdayStr ? "Yesterday"
        : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
      ;(groups[label] ??= []).push(e)
    }
    return groups
  }, [filtered, todayStr, yesterdayStr])

  return (
    <Shell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">History</h1>
          <div className="flex items-center gap-3 mt-1">
            <div className="flex items-center gap-1.5 text-sm text-amber-400">
              <Clock className="h-3.5 w-3.5" />
              <span className="font-semibold">{hoursSaved}h</span>
              <span className="text-stone-500">saved this week</span>
            </div>
            <span className="text-xs text-stone-600">{filtered.length} jobs</span>
          </div>
        </div>
        <select value={days} onChange={(e) => setDays(+e.target.value)} className="input w-auto text-sm">
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks…" className="input pl-9 w-full" />
        </div>
        {platforms.length > 1 && (
          <select value={platformFilter} onChange={(e) => setPlatformFilter(e.target.value)} className="input w-auto">
            <option value="">All platforms</option>
            {platforms.map(p => <option key={p} value={p}>{stripBrand(p)}</option>)}
          </select>
        )}
        {vias.length > 1 && (
          <select value={viaFilter} onChange={(e) => setViaFilter(e.target.value)} className="input w-auto">
            <option value="">All sources</option>
            {vias.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        )}
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2].map(g => (
            <div key={g}>
              <div className="mb-2 h-3 w-20 rounded bg-stone-800" />
              <div className="space-y-1">
                {[1, 2, 3].map(i => (
                  <div key={i} className="flex items-center gap-3 rounded-lg px-3 py-2">
                    <div className="flex-1 h-4 rounded bg-stone-800" />
                    <div className="h-3 w-16 rounded bg-stone-800" />
                    <div className="h-4 w-14 rounded bg-stone-800" />
                    <div className="h-3 w-10 rounded bg-stone-800" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <Clock className="h-10 w-10 text-stone-700" />
          <div>
            <p className="font-medium text-stone-400">{entries.length === 0 ? "No history yet" : "No matching jobs"}</p>
            <p className="text-sm text-stone-600">{entries.length === 0 ? "Completed tasks will appear here" : "Try adjusting your filters"}</p>
          </div>
          {(search || platformFilter || viaFilter) && entries.length > 0 && (
            <button onClick={() => { setSearch(""); setPlatformFilter(""); setViaFilter("") }}
              className="btn-secondary text-xs">Clear filters</button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([date, jobs]) => (
            <div key={date}>
              <h3 className="mb-2 text-xs font-semibold text-stone-500 uppercase tracking-wider">{date}</h3>
              <div className="space-y-1">
                {jobs.map((e, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2 hover:bg-stone-900/50 transition-colors">
                    <div className="flex-1 min-w-0 basis-full sm:basis-auto">
                      <span className="text-sm text-stone-200">{e.task}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {PLATFORM_URLS[e.platform] ? (
                        <a href={PLATFORM_URLS[e.platform]} target="_blank" rel="noreferrer" className="text-xs text-stone-500 hover:text-amber-400 transition-colors shrink-0">
                          {stripBrand(e.platform_name)} ↗
                        </a>
                      ) : (
                        <span className="text-xs text-stone-500 shrink-0">{stripBrand(e.platform_name)}</span>
                      )}
                      <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        e.via === "schedule" ? "bg-amber-500/20 text-amber-300"
                          : e.via === "summit" ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-stone-700 text-stone-300"
                      }`}>
                        {e.via === "schedule" ? "schedule" : e.via === "summit" ? "summit" : "manual"}
                      </span>
                      <span className="text-xs text-stone-600 shrink-0" title={new Date(e.at).toLocaleString()}>
                        {timeAgo(e.at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Shell>
  )
}
