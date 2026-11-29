"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { useAuth } from "@/lib/auth"
import { Shell } from "@/components/shell"
import { api, PLATFORM_URLS, stripBrand } from "@/lib/api"
import type { User, Job, Account, Schedule, Slot, HistoryEntry } from "@/lib/types"
import { Activity, Zap, Hash, Pause, Play, XCircle, RotateCcw, Mountain, LogIn, ExternalLink, Star, CalendarDays, Clock, ChevronDown, ChevronUp, RefreshCw, Timer } from "lucide-react"
import { useToast } from "@/components/toast"
import { useConfirm } from "@/components/confirm"
import { timeAgo } from "@/lib/time"
import { useSSE } from "@/lib/sse"

const STAT_COLORS = [
  { bg: "from-amber-500/15 to-amber-600/5", border: "border-amber-500/20", iconColor: "text-amber-500" },
  { bg: "from-emerald-500/15 to-emerald-600/5", border: "border-emerald-500/20", iconColor: "text-emerald-500" },
  { bg: "from-sky-500/15 to-sky-600/5", border: "border-sky-500/20", iconColor: "text-sky-500" },
  { bg: "from-violet-500/15 to-violet-600/5", border: "border-violet-500/20", iconColor: "text-violet-500" },
]

const DAY_SHORT: Record<string, string> = { monday: "Mon", tuesday: "Tue", wednesday: "Wed", thursday: "Thu", friday: "Fri", saturday: "Sat", sunday: "Sun" }

function UpdatedAgo({ date }: { date: Date }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick(t => t + 1), 10000)
    return () => clearInterval(id)
  }, [])
  const secs = Math.floor((Date.now() - date.getTime()) / 1000)
  const label = secs < 10 ? "just now" : secs < 60 ? `${secs}s ago` : `${Math.floor(secs / 60)}m ago`
  return <span className="text-[10px] text-stone-600 hidden sm:inline">{label}</span>
}

export default function DashboardPage() {
  const { user: me } = useAuth()
  const [senai, setSenai] = useState<User | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [slots, setSlots] = useState<Slot[]>([])

  const [hoursSaved, setHoursSaved] = useState<number | null>(null)
  const [recentActivity, setRecentActivity] = useState<HistoryEntry[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null)
  const { toast } = useToast()
  const { confirm: confirmDialog } = useConfirm()
  const prevJobs = useRef<Map<string, Job> | null>(null)

  const notify = useCallback((message: string, type: "success" | "error") => {
    toast(message, type)
    if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
      new Notification("Summit", { body: message })
    }
  }, [toast])

  const lastFull = useRef(0)

  const refresh = useCallback(async (quickPoll = false) => {
    if (!me) return
    setRefreshing(true)
    const now = Date.now()
    const doFull = !quickPoll || now - lastFull.current > 60000
    try {
      const [u, j] = await Promise.all([api.me(), api.jobs()])
      let a: { accounts?: Account[] }, s: { schedules?: Schedule[] }, sl: { platforms?: Slot[] }, h: { hours_saved_this_week?: number; jobs?: HistoryEntry[] } | null
      if (doFull) {
        lastFull.current = now
        ;[a, s, sl, h] = await Promise.all([api.accounts(true), api.schedules(), api.slots(), api.history(7).catch(() => null)])
      } else {
        a = {}; s = {}; sl = {}; h = null
      }
      setSenai(u)
      const newJobs: Job[] = j.jobs ?? []
      if (prevJobs.current && prevJobs.current.size > 0) {
        const newMap = new Map(newJobs.map(nj => [nj.id, nj]))
        for (const [id, prev] of prevJobs.current) {
          const cur = newMap.get(id)
          if (!cur) {
            notify(`${prev.task} completed`, "success")
          } else if (cur.progress?.error && !prev.progress?.error) {
            notify(`${cur.task} failed: ${cur.progress.error}`, "error")
          }
        }
      }
      prevJobs.current = new Map(newJobs.map(nj => [nj.id, nj]))
      setJobs(newJobs)
      if (a.accounts) {
        const allAccounts: Account[] = a.accounts
        allAccounts.sort((x, y) => (y.favourite ? 1 : 0) - (x.favourite ? 1 : 0))
        setAccounts(allAccounts)
      }
      if (s.schedules) setSchedules(s.schedules.filter((sc: Schedule) => sc.enabled))
      if (sl.platforms) setSlots(sl.platforms)
      if (h?.hours_saved_this_week != null) setHoursSaved(h.hours_saved_this_week)
      if (h?.jobs) setRecentActivity((h.jobs as HistoryEntry[]).slice(0, 8))
      if (doFull) {
        window.dispatchEvent(new CustomEvent("summit:counts", { detail: {
          jobs: newJobs.length,
          schedules: (s.schedules ?? []).length,
          accounts: (a.accounts ?? []).length,
        }}))
      }
    } catch (e) {
      if (lastRefresh) toast(e instanceof Error ? e.message : "Failed to refresh", "error")
    }
    setRefreshing(false)
    setLastRefresh(new Date())
  }, [me, toast, notify])

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const hasJobs = jobs.length > 0

  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission()
    }
    refresh()
  }, [])

  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    const ms = hasJobs ? 15000 : 60000
    intervalRef.current = setInterval(() => refresh(hasJobs), ms)
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [hasJobs, refresh])

  useEffect(() => {
    const onRefresh = () => refresh()
    window.addEventListener("summit:refresh", onRefresh)
    return () => window.removeEventListener("summit:refresh", onRefresh)
  }, [refresh])

  useSSE(useCallback((event: string, data: unknown) => {
    if (event === "jobs") {
      const sseJobs = data as Array<{ id: string; task: string; percent?: number; error?: string }>
      setJobs(prev => {
        const merged = prev.map(j => {
          const update = sseJobs.find(s => s.id === j.id)
          if (!update) return j
          return { ...j, progress: { ...j.progress, percent: update.percent, error: update.error } }
        })
        return merged
      })
    }
    if (event === "job_complete") {
      const { id } = data as { id: string }
      const job = jobs.find(j => j.id === id)
      if (job) notify(`${job.task} completed`, "success")
      refresh()
    }
  }, [jobs, notify, refresh]))

  const stats = senai
    ? [
        { Icon: Zap, label: "Schedules", value: String(schedules.length), ...STAT_COLORS[0] },
        { Icon: Hash, label: "Jobs today", value: `${senai.jobs_today} / ${senai.limits.jobs_per_day}`, ...STAT_COLORS[1] },
        { Icon: Activity, label: "Rate limit", value: `${senai.limits.requests_per_minute}/min`, ...STAT_COLORS[2] },
        { Icon: Timer, label: "Hours saved", value: hoursSaved != null ? `${hoursSaved}h` : "—", ...STAT_COLORS[3] },
      ]
    : []

  const [today, setToday] = useState("")
  const [greeting, setGreeting] = useState("Welcome back")
  useEffect(() => {
    const now = new Date()
    setToday(now.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase())
    const h = now.getHours()
    setGreeting(h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening")
  }, [])
  const todaySchedules = schedules.filter(s => s.day === today)
  const usedSlots = slots.filter(s => s.used > 0)

  return (
    <Shell>
      <div className="mb-8 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-stone-50 truncate">
            {greeting}, {me?.username ?? ""}
          </h1>
          <p className="mt-1 text-sm text-stone-500">Here's what's happening with your accounts</p>
        </div>
        <div className="flex items-center gap-1.5">
          {lastRefresh && <UpdatedAgo date={lastRefresh} />}
          <button onClick={refresh} title="Refresh" className="rounded-lg p-2 text-stone-500 hover:bg-stone-900 hover:text-stone-300 transition-colors">
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {!senai && (
        <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="rounded-2xl border border-stone-800 bg-stone-900/50 p-3 sm:p-5 animate-pulse">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="h-8 w-8 sm:h-10 sm:w-10 shrink-0 rounded-xl bg-stone-800" />
                <div className="space-y-2">
                  <div className="h-3 w-12 sm:w-16 rounded bg-stone-800" />
                  <div className="h-4 sm:h-5 w-16 sm:w-20 rounded bg-stone-800" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {stats.length > 0 && (
        <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 stagger-in">
          {stats.map(({ Icon, label, value, bg, border, iconColor }) => (
            <div key={label} className={`rounded-2xl border ${border} bg-gradient-to-br ${bg} p-3 sm:p-5`}>
              <div className="flex items-center gap-2 sm:gap-3">
                <div className={`flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-stone-950/50 ${iconColor}`}>
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] sm:text-xs font-medium text-stone-500">{label}</div>
                  <div className="text-sm sm:text-lg font-bold capitalize text-stone-100 truncate">{value}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Getting started banner */}
      {senai && accounts.length === 0 && todaySchedules.length === 0 && jobs.length === 0 && (
        <div className="mb-8 rounded-2xl border border-amber-500/20 bg-gradient-to-r from-amber-500/10 to-orange-500/5 p-5">
          <h2 className="text-sm font-semibold text-amber-300 mb-1">Get started</h2>
          <p className="text-xs text-stone-400 mb-3">Add a platform account, then start a task or set up a schedule.</p>
          <a href="/accounts" className="btn-primary inline-flex items-center gap-1.5 text-xs py-2 px-4">
            <LogIn className="h-3.5 w-3.5" /> Add your first account
          </a>
        </div>
      )}

      {/* Quick start + Today's schedules row */}
      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        {/* Run a task */}
        {accounts.length > 0 && (
          <div>
            <h2 className="mb-3 text-sm font-semibold text-stone-400 flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-amber-500" /> Run a task
            </h2>
            <div className="flex flex-wrap gap-2">
              {accounts.map((acc) => (
                <a key={acc.id} href={`/accounts?login=${acc.id}`}
                  className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-900 px-4 py-2.5 text-sm transition-all hover:border-amber-500/30 hover:bg-amber-500/5">
                  {acc.favourite ? <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" /> : <LogIn className="h-4 w-4 text-amber-400" />}
                  <span className="font-medium text-stone-200">{acc.alias || acc.name}</span>
                  <span className="text-xs text-stone-500">{stripBrand(acc.platform_name)}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Today's schedules */}
        <div>
          <h2 className="mb-3 text-sm font-semibold text-stone-400 flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-amber-500" /> Today's Schedules
          </h2>
          {todaySchedules.length === 0 ? (
            <p className="text-xs text-stone-600">No schedules today</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {todaySchedules.sort((a, b) => a.hour * 60 + a.minute - b.hour * 60 - b.minute).map(s => (
                <div key={s.id} className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-900 px-3 py-2 text-sm">
                  <Clock className="h-3.5 w-3.5 text-amber-400" />
                  <span className="font-mono text-stone-300">{String(s.hour).padStart(2, "0")}:{String(s.minute).padStart(2, "0")}</span>
                  <span className="text-stone-400">{s.account}</span>
                  <span className="text-xs text-stone-600">{stripBrand(s.platform_name)}</span>
                  <NextRun hour={s.hour} minute={s.minute} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Slot usage */}
      {usedSlots.length > 0 && (
        <div className="mb-8">
          <h2 className="mb-3 text-sm font-semibold text-stone-400">Active Slots</h2>
          <div className="flex flex-wrap gap-3">
            {usedSlots.map(s => (
              <div key={s.platform} className="rounded-xl border border-stone-800 bg-stone-900 px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <span className="text-sm text-stone-300">{stripBrand(s.platform_name)}</span>
                  <span className="text-xs text-stone-500">{s.used}/{s.limit}</span>
                </div>
                <div className="mt-1.5 h-1 w-24 overflow-hidden rounded-full bg-stone-800">
                  <div className="h-full rounded-full bg-amber-500" style={{ width: `${(s.used / s.limit) * 100}%` }} />
                </div>
                {s.slots?.length > 0 && (
                  <div className="mt-1.5 text-[10px] text-stone-600">
                    {s.slots.map((sl, i) => {
                      const frees = new Date(sl.frees_at)
                      const diff = Math.max(0, Math.floor((frees.getTime() - Date.now()) / 60000))
                      return <span key={i}>{i > 0 && " · "}{sl.account}: {diff > 0 ? `${diff}m left` : "done"}</span>
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      {recentActivity.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-stone-400 flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-amber-500" /> Recent Activity
            </h2>
            <a href="/history" className="text-xs text-stone-600 hover:text-amber-400 transition-colors">View all</a>
          </div>
          <div className="space-y-1">
            {recentActivity.map((entry, i) => (
              <div key={i} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-stone-900/50 transition-colors">
                <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span className="flex-1 min-w-0 text-sm text-stone-300 truncate">{entry.task}</span>
                <span className="text-xs text-stone-500 shrink-0">{stripBrand(entry.platform_name)}</span>
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                  entry.via === "schedule" ? "bg-amber-500/20 text-amber-300"
                    : entry.via === "summit" ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-stone-700 text-stone-300"
                }`}>{entry.via === "schedule" ? "schedule" : entry.via === "summit" ? "summit" : "manual"}</span>
                <span className="text-xs text-stone-600 shrink-0">{timeAgo(entry.at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-lg font-semibold text-stone-200">Active Jobs</h2>
        {jobs.length > 0 && (
          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-400">
            {jobs.length}
          </span>
        )}
        {jobs.filter(j => j.status === "running" || j.status === "queued").length > 1 && (
          <button onClick={async () => {
            const ok = await confirmDialog({
              title: "Cancel all jobs",
              message: `Cancel all ${jobs.filter(j => j.status === "running" || j.status === "queued").length} active jobs? This cannot be undone.`,
              confirm: "Cancel all",
              destructive: true,
            })
            if (!ok) return
            for (const j of jobs.filter(j => j.status === "running" || j.status === "queued")) {
              try { await api.cancelJob(j.id) } catch {}
            }
            toast("All jobs cancelled", "success")
            refresh()
          }} className="ml-auto text-xs text-stone-500 hover:text-red-400 transition-colors">
            Cancel all
          </button>
        )}
      </div>
      {jobs.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-12 text-center">
          <Mountain className="h-10 w-10 text-stone-700" />
          <div>
            <p className="font-medium text-stone-400">No active jobs</p>
            <p className="text-sm text-stone-600">
              <a href="/accounts" className="text-amber-500 hover:text-amber-400 transition-colors">Start a task</a> from the Accounts page
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} onAction={refresh} />
          ))}
        </div>
      )}
    </Shell>
  )
}

function JobCard({ job, onAction }: { job: Job; onAction: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const { toast } = useToast()
  const { confirm } = useConfirm()
  const pct = job.progress?.percent ?? 0
  const action = async (fn: () => Promise<unknown>, label: string) => {
    try { await fn(); toast(label, "success"); onAction() } catch { toast("Action failed", "error") }
  }
  const cancelJob = async () => {
    const ok = await confirm({
      title: "Cancel job",
      message: `Cancel "${job.task}" on ${stripBrand(job.platform_name)}? This cannot be undone.`,
      confirm: "Cancel job",
      destructive: true,
    })
    if (ok) action(() => api.cancelJob(job.id), "Job cancelled")
  }
  const statusColor = job.status === "running" ? "text-emerald-400" : job.status === "queued" ? "text-amber-400" : "text-stone-400"
  const timeSpent = job.progress?.time_spent
  const timeStr = timeSpent ? `${Math.floor(timeSpent / 60)}m ${timeSpent % 60}s` : null
  const eta = (timeSpent && pct > 5) ? Math.round((timeSpent / pct) * (100 - pct)) : null
  const etaStr = eta ? `~${Math.floor(eta / 60)}m ${eta % 60}s left` : null
  const elapsed = job.created_at ? Math.floor((Date.now() - new Date(job.created_at).getTime()) / 1000) : null
  const elapsedStr = elapsed ? `${Math.floor(elapsed / 60)}m ${elapsed % 60}s total` : null

  return (
    <div className="card">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-stone-100 truncate">{job.task}</span>
            {job.progress?.parts && job.progress.parts.length > 0 && (
              <button onClick={() => setExpanded(!expanded)} className="p-0.5 text-stone-500 hover:text-stone-300">
                {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs flex-wrap">
            {PLATFORM_URLS[job.platform] ? (
              <a href={PLATFORM_URLS[job.platform]} target="_blank" rel="noreferrer" className="text-stone-400 hover:text-amber-400 transition-colors">
                {stripBrand(job.platform_name)} ↗
              </a>
            ) : (
              <span className="text-stone-400">{stripBrand(job.platform_name)}</span>
            )}
            <span className="text-stone-700">·</span>
            <span className="text-stone-400">{job.account}</span>
            <span className="text-stone-700">·</span>
            <span className={`font-medium ${statusColor} flex items-center gap-1`}>
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${
                job.status === "running" ? "bg-emerald-400 animate-pulse" : job.status === "queued" ? "bg-amber-400 animate-pulse" : "bg-stone-500"
              }`} />
              {job.status}
            </span>
            {job.position != null && <span className="text-stone-500">Queue: #{job.position}/{job.queue_length}</span>}
            {timeStr && <><span className="text-stone-700">·</span><span className="text-stone-500">{timeStr} active</span></>}
            {elapsedStr && <><span className="text-stone-700">·</span><span className="text-stone-500">{elapsedStr}</span></>}
            {etaStr && <><span className="text-stone-700">·</span><span className="text-emerald-500/70">{etaStr}</span></>}
            {!etaStr && job.created_at && <><span className="text-stone-700">·</span><span className="text-stone-600">{timeAgo(job.created_at)}</span></>}
          </div>
        </div>
        <div className="flex gap-0.5 shrink-0">
          {job.progress?.answers_url && (
            <a href={job.progress.answers_url} target="_blank" rel="noreferrer" title="View answers"
              className="rounded-lg p-2 text-stone-500 hover:bg-stone-800 hover:text-amber-400 transition-colors">
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {job.status === "running" && (
            <IconBtn title="Pause" onClick={() => action(() => api.pauseJob(job.id), "Job paused")}>
              <Pause className="h-3.5 w-3.5" />
            </IconBtn>
          )}
          {job.paused_until && (
            <IconBtn title="Resume" onClick={() => action(() => api.resumeJob(job.id), "Job resumed")}>
              <Play className="h-3.5 w-3.5" />
            </IconBtn>
          )}
          {job.can_retry && (
            <IconBtn title="Retry" onClick={() => action(() => api.retryJob(job.id), "Retrying job")}>
              <RotateCcw className="h-3.5 w-3.5" />
            </IconBtn>
          )}
          {(job.status === "running" || job.status === "queued") && (
            <IconBtn title="Cancel" onClick={cancelJob}>
              <XCircle className="h-3.5 w-3.5" />
            </IconBtn>
          )}
        </div>
      </div>
      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs text-stone-500">
          <span>{job.progress?.text}</span>
          <span className="font-mono">{pct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-stone-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              job.status === "running" ? "bg-gradient-to-r from-emerald-500 to-emerald-400"
                : job.status === "queued" ? "bg-gradient-to-r from-amber-500 to-orange-500"
                : "bg-stone-600"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Expanded: parts + stats */}
      {expanded && job.progress?.parts && (
        <div className="mt-3 space-y-1.5 border-t border-stone-800 pt-3">
          {job.progress.parts.map((p) => (
            <div key={p.name} className="flex items-center gap-2 text-xs">
              <span className="w-28 truncate text-stone-400">{p.name}</span>
              <div className="flex-1 h-1.5 overflow-hidden rounded-full bg-stone-800">
                <div className="h-full rounded-full bg-amber-500/60" style={{ width: `${p.percent}%` }} />
              </div>
              <span className="w-14 text-right font-mono text-stone-500">{p.percent}%</span>
              <span className="text-stone-600">{p.current}</span>
            </div>
          ))}
        </div>
      )}

      {(job.progress?.stats?.length ?? 0) > 0 && (
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-stone-500">
          {job.progress.stats.map((s) => (
            <span key={s.label} className="rounded-lg bg-stone-900 px-2 py-1">
              <span className="text-stone-400">{s.label}:</span> {s.value}
            </span>
          ))}
        </div>
      )}

      {job.progress?.error && (
        <div className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">
          {job.progress.error}
        </div>
      )}
    </div>
  )
}

function NextRun({ hour, minute }: { hour: number; minute: number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick(t => t + 1), 60000)
    return () => clearInterval(id)
  }, [])
  const now = new Date()
  const target = new Date(now)
  target.setHours(hour, minute, 0, 0)
  if (target <= now) return <span className="text-[10px] text-stone-600">done</span>
  const diff = Math.floor((target.getTime() - now.getTime()) / 60000)
  const h = Math.floor(diff / 60)
  const m = diff % 60
  return <span className="text-[10px] text-emerald-500/70">in {h > 0 ? `${h}h ` : ""}{m}m</span>
}

function IconBtn({ children, title, onClick }: { children: React.ReactNode; title: string; onClick: () => void }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className="rounded-lg p-2 text-stone-500 hover:bg-stone-800 hover:text-stone-200 transition-colors"
    >
      {children}
    </button>
  )
}
