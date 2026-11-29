"use client"

import { useEffect, useState, useCallback, useMemo } from "react"
import { useAuth } from "@/lib/auth"
import { Shell } from "@/components/shell"
import { stripBrand } from "@/lib/api"
import { Users, Clock, Trophy, TrendingUp, Flame, Search } from "lucide-react"
import { timeAgo } from "@/lib/time"

interface FeedEntry {
  task: string
  platform: string
  platform_name: string
  via: string
  at: string
  username: string | null
}

export default function CommunityPage() {
  const { user } = useAuth()
  const [feed, setFeed] = useState<FeedEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")

  const refresh = useCallback(async () => {
    if (!user) return
    try {
      const res = await fetch("/api/community")
      if (res.ok) {
        const data = await res.json()
        setFeed(data.feed ?? [])
      }
    } catch {} finally { setLoading(false) }
  }, [user])

  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    const h = () => refresh()
    window.addEventListener("summit:refresh", h)
    return () => window.removeEventListener("summit:refresh", h)
  }, [refresh])

  const [todayStr, setTodayStr] = useState("")
  const [yesterdayStr, setYesterdayStr] = useState("")
  useEffect(() => {
    const now = new Date()
    setTodayStr(now.toDateString())
    const y = new Date(now)
    y.setDate(y.getDate() - 1)
    setYesterdayStr(y.toDateString())
  }, [])

  const filtered = useMemo(() => {
    if (!search) return feed
    const q = search.toLowerCase()
    return feed.filter(e => e.task.toLowerCase().includes(q) || (e.username || "").toLowerCase().includes(q) || e.platform_name.toLowerCase().includes(q))
  }, [feed, search])

  const grouped = useMemo(() => {
    const groups: Record<string, FeedEntry[]> = {}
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

  const userColors: Record<string, string> = {}
  const palette = ["bg-amber-500", "bg-emerald-500", "bg-sky-500", "bg-violet-500", "bg-rose-500", "bg-teal-500"]
  let ci = 0
  for (const e of feed) {
    const name = e.username || "Someone"
    if (!(name in userColors)) {
      userColors[name] = palette[ci++ % palette.length]
    }
  }

  return (
    <Shell>
      <div className="mb-6">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-amber-500" />
          <h1 className="text-xl font-bold">Community</h1>
        </div>
        <p className="mt-1 text-sm text-stone-500">See what everyone's been working on this week</p>
      </div>

      {feed.length > 0 && (() => {
        const counts: Record<string, number> = {}
        const streaks: Record<string, number> = {}
        for (const e of feed) {
          const name = e.username || "Someone"
          counts[name] = (counts[name] ?? 0) + 1
        }
        const byDay: Record<string, Set<string>> = {}
        for (const e of feed) {
          const day = new Date(e.at).toDateString()
          ;(byDay[day] ??= new Set()).add(e.username || "Someone")
        }
        const days = Object.keys(byDay).sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
        for (const name of Object.keys(counts)) {
          let streak = 0
          for (const d of days) {
            if (byDay[d].has(name)) streak++
            else break
          }
          streaks[name] = streak
        }
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1])
        const medals = ["text-amber-400", "text-stone-300", "text-orange-400"]
        return (
          <div className="mb-6 space-y-4">
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-900 px-4 py-2.5">
                <TrendingUp className="h-4 w-4 text-amber-400" />
                <span className="text-sm text-stone-300"><span className="font-semibold text-stone-100">{feed.length}</span> tasks this week</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-900 px-4 py-2.5">
                <Users className="h-4 w-4 text-emerald-400" />
                <span className="text-sm text-stone-300"><span className="font-semibold text-stone-100">{sorted.length}</span> active users</span>
              </div>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-900 p-4">
              <h3 className="mb-3 text-xs font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 text-amber-400" /> Leaderboard
              </h3>
              <div className="space-y-2">
                {sorted.map(([name, count], i) => {
                  const pct = (count / sorted[0][1]) * 100
                  const isMe = name === user?.username
                  return (
                    <div key={name} className={`flex items-center gap-3 ${isMe ? "rounded-lg bg-amber-500/5 -mx-1 px-1 py-0.5" : ""}`}>
                      <span className={`w-5 text-right text-xs font-bold ${medals[i] ?? "text-stone-600"}`}>
                        {i < 3 ? ["1st", "2nd", "3rd"][i] : `${i + 1}`}
                      </span>
                      <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${userColors[name]} ${isMe ? "ring-2 ring-amber-500/50" : ""}`}>
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <span className={`text-sm font-medium w-24 truncate ${isMe ? "text-amber-300" : "text-stone-200"}`}>{name}{isMe ? " (you)" : ""}</span>
                      <div className="flex-1 h-2 rounded-full bg-stone-800 overflow-hidden">
                        <div className="h-full rounded-full bg-amber-500/60 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs font-mono text-stone-400 w-8 text-right">{count}</span>
                      {streaks[name] > 1 && (
                        <span className="flex items-center gap-0.5 text-[10px] text-orange-400">
                          <Flame className="h-3 w-3" />{streaks[name]}d
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )
      })()}

      {feed.length > 3 && (
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks, users, platforms…" className="input pl-9 w-full" />
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map(g => (
            <div key={g}>
              <div className="mb-2 h-3 w-20 rounded skeleton" />
              <div className="space-y-1">
                {[1, 2, 3].map(i => (
                  <div key={i} className="flex items-center gap-3 rounded-lg px-3 py-2.5">
                    <div className="h-7 w-7 rounded-full skeleton" />
                    <div className="flex-1 h-4 rounded skeleton" />
                    <div className="h-3 w-16 rounded skeleton" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <Clock className="h-10 w-10 text-stone-700" />
          <p className="font-medium text-stone-400">{feed.length === 0 ? "No activity yet" : "No matching activity"}</p>
          <p className="text-sm text-stone-600">{feed.length === 0 ? "Completed tasks from all users will appear here" : "Try adjusting your search"}</p>
          {search && feed.length > 0 && (
            <button onClick={() => setSearch("")} className="btn-secondary text-xs">Clear search</button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([date, entries]) => (
            <div key={date}>
              <h3 className="mb-2 text-xs font-semibold text-stone-500 uppercase tracking-wider">{date}</h3>
              <div className="space-y-1">
                {entries.map((e, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-stone-900/50 transition-colors">
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${userColors[e.username || "Someone"]}`}>
                      {(e.username || "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-stone-200">{e.username || "Someone"}</span>
                        <span className="text-xs text-stone-600">completed</span>
                      </div>
                      <span className="text-sm text-stone-400 truncate block">{e.task}</span>
                    </div>
                    <span className="text-xs text-stone-500 shrink-0">{stripBrand(e.platform_name)}</span>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      e.via === "schedule" ? "bg-amber-500/20 text-amber-300" : e.via === "summit" ? "bg-emerald-500/20 text-emerald-300" : "bg-stone-700 text-stone-300"
                    }`}>{e.via === "schedule" ? "schedule" : e.via === "summit" ? "summit" : "manual"}</span>
                    <span className="text-xs text-stone-600 shrink-0">{timeAgo(e.at)}</span>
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
