"use client"

import { useEffect, useState, useCallback } from "react"
import { useAuth } from "@/lib/auth"
import { Shell } from "@/components/shell"
import { Tabs } from "@/components/tabs"
import { api, stripBrand } from "@/lib/api"
import type { Schedule, Account, PlatformSettings } from "@/lib/types"
import { Plus, Trash2, ToggleLeft, ToggleRight, Clock, Settings2, Zap, CalendarDays, Bell, Copy, Bookmark } from "lucide-react"
import { useToast } from "@/components/toast"
import { useConfirm } from "@/components/confirm"

interface SlotInfo { accountSlots: number; scheduleSlots: number; jobSlots: number; accountsUsed: number; schedulesUsed: number; jobsUsedToday: number }
interface DayCapacity { scheduled: number; limit: number; available: number; urgent: number }
interface CapacityInfo { dailyLimit: number; reservedForUrgent: number; schedulable: number; jobsToday: number; capacity: Record<string, DayCapacity> }

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const TIME_PRESETS = [
  { label: "Morning", hour: 8, minute: 0 },
  { label: "After school", hour: 16, minute: 0 },
  { label: "Evening", hour: 18, minute: 0 },
  { label: "Night", hour: 21, minute: 0 },
]

const TEMPLATES = [
  { name: "Weekday homework", desc: "Mon–Fri after school", days: ["monday", "tuesday", "wednesday", "thursday", "friday"], hour: 16, minute: 0 },
  { name: "Every evening", desc: "All 7 days at 6pm", days: DAYS, hour: 18, minute: 0 },
  { name: "Weekend catchup", desc: "Sat & Sun morning", days: ["saturday", "sunday"], hour: 10, minute: 0 },
  { name: "Twice a week", desc: "Tue & Thu evening", days: ["tuesday", "thursday"], hour: 18, minute: 0 },
  { name: "Night owl", desc: "Every day at 9pm", days: DAYS, hour: 21, minute: 0 },
  { name: "School mornings", desc: "Mon–Fri before school", days: ["monday", "tuesday", "wednesday", "thursday", "friday"], hour: 7, minute: 30 },
]

export default function SchedulesPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState("schedules")
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [limit, setLimit] = useState(0)
  const [used, setUsed] = useState(0)
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editSettings, setEditSettings] = useState<PlatformSettings | null>(null)
  const [loading, setLoading] = useState(true)

  const [todayName, setTodayName] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [accountId, setAccountId] = useState("")
  const [selectedDays, setSelectedDays] = useState<string[]>(["monday"])
  const [hour, setHour] = useState(18)
  const [minute, setMinute] = useState(0)
  const [xpBoost, setXpBoost] = useState(false)
  const [xpAmount, setXpAmount] = useState(100)
  const [slots, setSlots] = useState<SlotInfo | null>(null)
  const [capacity, setCapacity] = useState<CapacityInfo | null>(null)
  const [requestingSlot, setRequestingSlot] = useState(false)
  const { toast } = useToast()
  const { confirm } = useConfirm()

  useEffect(() => {
    setTodayName(new Date().toLocaleDateString("en-US", { weekday: "long" }).toLowerCase())
  }, [])

  const refresh = useCallback(async () => {
    if (!user) return
    try {
      const [s, a, sl, cap] = await Promise.all([
        api.schedules(), api.accounts(),
        api.userSlots().catch(() => null),
        api.capacity().catch(() => null),
      ])
      setSchedules(s.schedules ?? [])
      setLimit(s.limit ?? 0)
      setUsed(s.used ?? 0)
      setAccounts(a.accounts ?? [])
      if (sl) setSlots(sl as SlotInfo)
      if (cap) setCapacity(cap as CapacityInfo)
    } catch {} finally { setLoading(false) }
  }, [user])

  useEffect(() => { refresh() }, [refresh])

  useEffect(() => {
    const h = () => refresh()
    window.addEventListener("summit:refresh", h)
    return () => window.removeEventListener("summit:refresh", h)
  }, [refresh])

  const toggleDay = (d: string) => {
    setSelectedDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])
  }

  const applyPreset = (p: typeof TIME_PRESETS[0]) => {
    setHour(p.hour)
    setMinute(p.minute)
  }

  const create = async () => {
    if (!accountId || selectedDays.length === 0 || submitting) return
    setSubmitting(true)
    try {
      for (const day of selectedDays) {
        const body: Record<string, unknown> = { account_id: accountId, day, hour, minute }
        if (xpBoost) body.independent_learning = { amount: xpAmount, level: 5, curriculum: "default" }
        await api.createSchedule(body)
      }
      setShowForm(false)
      setSelectedDays(["monday"])
      setXpBoost(false)
      toast(`Created ${selectedDays.length} schedule${selectedDays.length > 1 ? "s" : ""}`, "success")
      refresh()
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to create schedule", "error")
    } finally {
      setSubmitting(false)
    }
  }

  const toggle = async (s: Schedule) => {
    try { await api.patchSchedule(s.id, { enabled: !s.enabled }); refresh() }
    catch { toast("Failed to toggle schedule", "error") }
  }

  const toggleAll = async (enabled: boolean) => {
    try { await api.patchAllSchedules({ enabled }); refresh() }
    catch { toast("Failed to update schedules", "error") }
  }

  const remove = async (s: Schedule) => {
    const ok = await confirm({
      title: "Delete schedule",
      message: `Delete the ${s.day} ${String(s.hour).padStart(2, "0")}:${String(s.minute).padStart(2, "0")} schedule for ${s.account}?`,
      confirm: "Delete",
      destructive: true,
    })
    if (!ok) return
    try {
      await api.deleteSchedule(s.id)
      toast("Schedule deleted", "success")
      refresh()
    } catch (e) { toast(e instanceof Error ? e.message : "Failed to delete", "error") }
  }

  const openSettings = async (s: Schedule) => {
    setEditId(s.id)
    try { setEditSettings(await api.scheduleSettings(s.id)) } catch { toast("Failed to load settings", "error") }
  }

  const saveSettings = async () => {
    if (!editId || !editSettings) return
    try {
      await api.patchScheduleSettings(editId, editSettings.settings)
      toast("Settings saved", "success")
      setEditId(null)
      setEditSettings(null)
    } catch { toast("Failed to save settings", "error") }
  }

  const grouped = DAYS.reduce((acc, day) => {
    acc[day] = schedules.filter(s => s.day === day)
    return acc
  }, {} as Record<string, Schedule[]>)

  const atScheduleLimit = slots && slots.schedulesUsed >= slots.scheduleSlots
  const requestMoreSlots = async () => {
    setRequestingSlot(true)
    try {
      await api.requestSlot("schedule")
      toast("Slot request sent to admin", "success")
    } catch (e) {
      toast(e instanceof Error && e.message.includes("409") ? "Request already pending" : "Failed to send request", "error")
    } finally { setRequestingSlot(false) }
  }

  return (
    <Shell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Schedules</h1>
          <div className="flex items-center gap-2 text-sm text-stone-400">
            <span>{used} / {limit} API slots</span>
            {slots && (
              <>
                <span className="text-stone-700">·</span>
                <span>{slots.schedulesUsed}/{slots.scheduleSlots} user slots</span>
              </>
            )}
            {atScheduleLimit && user?.role !== "admin" && (
              <button onClick={requestMoreSlots} disabled={requestingSlot} className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 transition-colors">
                <Bell className="h-3 w-3" /> {requestingSlot ? "Sending…" : "Request more"}
              </button>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => toggleAll(true)} className="btn-secondary text-xs px-2 sm:px-5">Enable all</button>
          <button onClick={() => toggleAll(false)} className="btn-secondary text-xs px-2 sm:px-5">Disable all</button>
          <button onClick={() => setShowForm(true)} disabled={!!atScheduleLimit} className="btn-primary flex items-center gap-1.5 disabled:opacity-50">
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </div>

      <Tabs
        tabs={[
          { id: "schedules", label: "Schedules", icon: <CalendarDays className="h-4 w-4" /> },
          { id: "timeline", label: "Timeline", icon: <Clock className="h-4 w-4" /> },
          { id: "templates", label: "Templates", icon: <Bookmark className="h-4 w-4" /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      {/* Create form */}
      {showForm && (
        <div className="mb-6 max-w-md space-y-4 rounded-xl border border-stone-800 bg-stone-900 p-5">
          <Field label="Account">
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="input">
              <option value="">Select…</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.alias || a.name} ({stripBrand(a.platform_name)})</option>
              ))}
            </select>
          </Field>

          {/* Multi-day selector */}
          <div>
            <label className="mb-2 block text-sm font-medium text-stone-300">Days</label>
            <div className="flex gap-1.5">
              {DAYS.map((d, i) => {
                const dayFull = capacity?.capacity[d]?.available === 0
                return (
                  <button key={d} onClick={() => !dayFull && toggleDay(d)}
                    title={dayFull ? `${DAY_SHORT[i]} is at capacity` : undefined}
                    className={`flex-1 rounded-lg py-2 text-xs font-medium transition-all ${
                      dayFull ? "bg-red-500/10 text-red-400/60 cursor-not-allowed" :
                      selectedDays.includes(d)
                        ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                        : "bg-stone-800 text-stone-500 hover:text-stone-300"
                    }`}
                  >
                    {DAY_SHORT[i]}
                  </button>
                )
              })}
            </div>
            {capacity && selectedDays.some(d => capacity.capacity[d]?.available === 0) && (
              <p className="mt-1.5 text-xs text-red-400">Some selected days are at capacity — those schedules won&apos;t run</p>
            )}
          </div>

          {/* Time presets */}
          <div>
            <label className="mb-2 block text-sm font-medium text-stone-300">Time</label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {TIME_PRESETS.map(p => (
                <button key={p.label} onClick={() => applyPreset(p)}
                  className={`rounded-lg px-3 py-1.5 text-xs transition-all ${
                    hour === p.hour && minute === p.minute
                      ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                      : "bg-stone-800 text-stone-500 hover:text-stone-300"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2 items-center">
              <input type="number" min={0} max={23} value={hour} onChange={(e) => setHour(+e.target.value)} className="input w-20" />
              <span className="text-stone-500">:</span>
              <input type="number" min={0} max={59} value={minute} onChange={(e) => setMinute(+e.target.value)} className="input w-20" />
            </div>
          </div>

          {/* XP Boost toggle */}
          {accounts.find(a => a.id === accountId)?.platform === "maths" && (
            <div className="rounded-lg border border-stone-700 bg-stone-800/50 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-400" />
                  <span className="text-sm text-stone-200">XP Boost</span>
                </div>
                <button onClick={() => setXpBoost(!xpBoost)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${xpBoost ? "bg-amber-600" : "bg-stone-700"}`}>
                  <span className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-white transition-transform ${xpBoost ? "translate-x-5" : ""}`} />
                </button>
              </div>
              {xpBoost && (
                <div className="flex items-center gap-2">
                  <label className="text-xs text-stone-400">XP:</label>
                  <input type="number" min={50} max={500} step={50} value={xpAmount}
                    onChange={(e) => setXpAmount(+e.target.value)} className="input w-24 text-sm" />
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={create} disabled={submitting || !accountId || selectedDays.length === 0} className="btn-primary">
              {submitting ? "Creating…" : `Create ${selectedDays.length > 1 ? `${selectedDays.length} schedules` : "schedule"}`}
            </button>
            <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {/* Schedule settings editor */}
      {editId && editSettings && (
        <div className="mb-6 max-w-md space-y-3 rounded-xl border border-amber-500/20 bg-stone-900 p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-200">
            <Settings2 className="h-4 w-4 text-amber-400" /> Schedule Override
          </h3>
          <p className="text-xs text-stone-500">These settings override platform defaults for this schedule only</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Min score">
              <input type="number" min={0} max={100} value={editSettings.settings.min} onChange={(e) =>
                setEditSettings({ ...editSettings, settings: { ...editSettings.settings, min: +e.target.value } })
              } className="input" />
            </Field>
            <Field label="Max score">
              <input type="number" min={0} max={100} value={editSettings.settings.max} onChange={(e) =>
                setEditSettings({ ...editSettings, settings: { ...editSettings.settings, max: +e.target.value } })
              } className="input" />
            </Field>
          </div>
          <Field label="Speed">
            <div className="flex gap-2">
              {["realistic", "fast", "fixed"].map(m => (
                <button key={m} onClick={() => setEditSettings({ ...editSettings, settings: { ...editSettings.settings, time_mode: m } })}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                    editSettings.settings.time_mode === m
                      ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                      : "bg-stone-800 text-stone-400 hover:text-stone-200"
                  }`}
                >
                  {m === "realistic" ? "Realistic" : m === "fast" ? "Fast" : "Fixed"}
                </button>
              ))}
            </div>
          </Field>
          {editSettings.settings.time_mode === "fixed" && (
            <div>
              <label className="mb-2 block text-xs font-medium text-stone-400">How long it should take</label>
              <div className="flex flex-wrap gap-2">
                {[{ label: "10 min", value: 600 }, { label: "20 min", value: 1200 }, { label: "30 min", value: 1800 }, { label: "45 min", value: 2700 }, { label: "60 min", value: 3600 }].map(p => (
                  <button key={p.value} onClick={() => setEditSettings({ ...editSettings, settings: { ...editSettings.settings, total_time: p.value } })}
                    className={`rounded-lg px-3 py-1.5 text-xs transition-all ${
                      editSettings.settings.total_time === p.value
                        ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                        : "bg-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <input type="range" min={60} max={7200} step={60} value={editSettings.settings.total_time}
                onChange={(e) => setEditSettings({ ...editSettings, settings: { ...editSettings.settings, total_time: +e.target.value } })}
                className="mt-3 w-full"
              />
              <div className="mt-1 text-xs text-stone-500 text-center">{Math.floor(editSettings.settings.total_time / 60)} min {editSettings.settings.total_time % 60}s</div>
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={saveSettings} className="btn-primary text-sm">Save override</button>
            <button onClick={() => { setEditId(null); setEditSettings(null) }} className="btn-secondary text-sm">Cancel</button>
          </div>
        </div>
      )}

      {/* List view */}
      {tab === "schedules" && loading && (
        <div className="space-y-2 animate-pulse">
          {[1, 2, 3].map(i => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900 p-4">
              <div className="flex-1 space-y-2">
                <div className="h-4 w-28 rounded bg-stone-800" />
                <div className="h-3 w-48 rounded bg-stone-800" />
              </div>
              <div className="flex gap-1.5">
                {[1, 2, 3].map(j => <div key={j} className="h-7 w-7 rounded-lg bg-stone-800" />)}
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === "schedules" && !loading && (
        schedules.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <CalendarDays className="h-10 w-10 text-stone-700" />
            <div>
              <p className="font-medium text-stone-400">No schedules yet</p>
              <p className="text-sm text-stone-600">Create one to automate your tasks</p>
            </div>
            <button onClick={() => setShowForm(true)} className="btn-primary flex items-center gap-1.5 text-sm">
              <Plus className="h-4 w-4" /> Create schedule
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {schedules.map((s) => (
              <div key={s.id} className={`flex items-center gap-3 rounded-xl border p-4 transition-all ${
                s.enabled ? "border-stone-800 bg-stone-900" : "border-stone-800/50 bg-stone-900/50 opacity-60"
              }`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{s.account}</span>
                    {s.independent_learning && (
                      <span className="flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-400">
                        <Zap className="h-3 w-3" /> XP
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-stone-400">
                    {stripBrand(s.platform_name)} · {s.day.charAt(0).toUpperCase() + s.day.slice(1)} at {String(s.hour).padStart(2, "0")}:{String(s.minute).padStart(2, "0")}
                    {s.task && ` · ${s.task}`}
                    {s.runs_left != null && ` · ${s.runs_left} left`}
                    {s.enabled && s.day === todayName && <NextRun hour={s.hour} minute={s.minute} />}
                  </div>
                </div>
                <button onClick={() => {
                  setAccountId(s.account_id)
                  setHour(s.hour); setMinute(s.minute)
                  setSelectedDays(["monday"])
                  if (s.independent_learning) { setXpBoost(true); setXpAmount(s.independent_learning.amount) }
                  setShowForm(true)
                }} title="Duplicate" className="p-1.5 text-stone-400 hover:text-emerald-400">
                  <Copy className="h-4 w-4" />
                </button>
                <button onClick={() => openSettings(s)} title="Settings" className="p-1.5 text-stone-400 hover:text-amber-400">
                  <Settings2 className="h-4 w-4" />
                </button>
                <button onClick={() => toggle(s)} title={s.enabled ? "Disable" : "Enable"} className="p-1.5 text-stone-400 hover:text-white">
                  {s.enabled ? <ToggleRight className="h-5 w-5 text-amber-400" /> : <ToggleLeft className="h-5 w-5" />}
                </button>
                <button onClick={() => remove(s)} title="Delete" className="p-1.5 text-stone-400 hover:text-red-400">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* Timeline view */}
      {tab === "timeline" && (
        <div className="space-y-1">
          {capacity && (
            <div className="mb-3 rounded-lg border border-stone-800 bg-stone-900 p-3 text-xs text-stone-400">
              Daily limit: {capacity.dailyLimit} jobs · {capacity.reservedForUrgent} reserved for urgent · {capacity.schedulable} schedulable
            </div>
          )}
          {DAYS.map((d, i) => {
            const isToday = d === todayName
            const cap = capacity?.capacity[d]
            const full = cap && cap.available <= 0
            return (
            <div key={d} className="flex gap-3 items-start">
              <div className={`w-10 shrink-0 pt-2 text-xs font-medium ${isToday ? "text-amber-400" : "text-stone-500"}`}>{DAY_SHORT[i]}</div>
              <div className={`flex-1 min-h-[2.5rem] border-l pl-3 py-1 ${isToday ? "border-amber-500/40" : "border-stone-800"}`}>
                {cap && (
                  <div className="mb-1 flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded-full bg-stone-800 overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${full ? "bg-red-500" : "bg-amber-500"}`}
                        style={{ width: `${Math.min(100, (cap.scheduled / cap.limit) * 100)}%` }} />
                    </div>
                    <span className={`text-[10px] font-medium ${full ? "text-red-400" : "text-stone-500"}`}>
                      {cap.scheduled}/{cap.limit}{full ? " FULL" : ""}
                    </span>
                  </div>
                )}
                {grouped[d].length === 0 ? (
                  <span className="text-xs text-stone-700">—</span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {grouped[d].sort((a, b) => a.hour * 60 + a.minute - b.hour * 60 - b.minute).map(s => (
                      <div key={s.id} className={`rounded-lg px-2.5 py-1 text-xs ${
                        s.enabled
                          ? "bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/20"
                          : "bg-stone-800/50 text-stone-600 line-through"
                      }`}>
                        <span className="font-mono">{String(s.hour).padStart(2, "0")}:{String(s.minute).padStart(2, "0")}</span>
                        {" "}{s.account}
                        {s.independent_learning && <Zap className="inline ml-1 h-3 w-3" />}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            )
          })}
        </div>
      )}
      {/* Templates */}
      {tab === "templates" && (
        <div className="space-y-3">
          <p className="text-sm text-stone-400">Pick a template to pre-fill the schedule form</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {TEMPLATES.map(t => (
              <button key={t.name} onClick={() => {
                setSelectedDays(t.days)
                setHour(t.hour)
                setMinute(t.minute)
                setShowForm(true)
                setTab("schedules")
              }}
                className="rounded-xl border border-stone-800 bg-stone-900 p-4 text-left hover:border-amber-500/30 hover:bg-stone-900/80 transition-all group"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Bookmark className="h-4 w-4 text-amber-500 group-hover:text-amber-400" />
                  <span className="text-sm font-medium text-stone-200">{t.name}</span>
                </div>
                <p className="text-xs text-stone-500">{t.desc}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {t.days.map(d => (
                    <span key={d} className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-400">
                      {DAY_SHORT[DAYS.indexOf(d)]}
                    </span>
                  ))}
                  <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-400 font-mono">
                    {String(t.hour).padStart(2, "0")}:{String(t.minute).padStart(2, "0")}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </Shell>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-stone-300">{label}</label>
      {children}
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
  if (target <= now) return <> · <span className="text-stone-600">ran today</span></>
  const diff = Math.floor((target.getTime() - now.getTime()) / 60000)
  const h = Math.floor(diff / 60)
  const m = diff % 60
  return <> · <span className="text-emerald-500/70">in {h > 0 ? `${h}h ` : ""}{m}m</span></>
}
