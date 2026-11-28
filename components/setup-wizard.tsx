"use client"

import { useState, useEffect, useCallback } from "react"
import { api, stripBrand } from "@/lib/api"
import type { Platform, Login, Task } from "@/lib/types"
import {
  Mountain, ChevronRight, ChevronLeft, Check, Eye, EyeOff,
  Loader2, CheckSquare, Square, CalendarDays, Clock, Zap,
  BookOpen, Sliders, Rocket, CheckCheck,
} from "lucide-react"

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const STEPS = ["Welcome", "Add Account", "Configure", "Schedule", "Done"]

interface Props {
  userId: string
  onComplete: () => void
}

export function SetupWizard({ userId, onComplete }: Props) {
  const [step, setStep] = useState(0)

  // Step 1: Add account
  const [platforms, setPlatforms] = useState<Platform[]>([])
  const [platform, setPlatform] = useState("")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [school, setSchool] = useState("")
  const [showPw, setShowPw] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)
  const [loginState, setLoginState] = useState<Login | null>(null)
  const [loginError, setLoginError] = useState("")
  const [accountAdded, setAccountAdded] = useState(false)
  const [addedPlatform, setAddedPlatform] = useState("")
  const [accountCount, setAccountCount] = useState(0)

  // Task selection
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bookwork, setBookwork] = useState<"high" | "medium" | "low">("low")
  const [workingOutPdf, setWorkingOutPdf] = useState(false)
  const [tasksStarted, setTasksStarted] = useState(false)

  // Step 2: Score settings
  const [minScore, setMinScore] = useState(60)
  const [maxScore, setMaxScore] = useState(90)
  const [timeMode, setTimeMode] = useState("realistic")

  // Step 3: Schedule
  const [schedDays, setSchedDays] = useState<string[]>([])
  const [schedHour, setSchedHour] = useState(18)
  const [schedMinute, setSchedMinute] = useState(0)
  const [addedAccountId, setAddedAccountId] = useState("")

  useEffect(() => {
    api.platforms().then(r => setPlatforms(r.platforms ?? [])).catch(() => {})
  }, [])

  const startLogin = async () => {
    setLoggingIn(true)
    setLoginError("")
    try {
      const { id } = await api.login({ platform, username, password, school: school || undefined, save: true })
      pollLogin(id)
    } catch (e) {
      setLoginError(e instanceof Error ? e.message : "Login failed")
      setLoggingIn(false)
    }
  }

  const pollLogin = (id: string) => {
    const poll = async () => {
      const status = await api.loginStatus(id)
      setLoginState(status)
      if (status.status === "ready") {
        setLoggingIn(false)
        setAccountAdded(true)
        setAddedPlatform(status.platform)
        setAccountCount(c => c + 1)
        if (status.account?.id) setAddedAccountId(status.account.id)
      } else if (status.error) {
        setLoginError(status.error)
        setLoggingIn(false)
      } else {
        setTimeout(poll, 2000)
      }
    }
    poll()
  }

  const startTasks = async () => {
    if (!loginState || selected.size === 0) return
    try {
      const body: Record<string, unknown> = { tasks: Array.from(selected) }
      if (loginState.platform === "maths") {
        body.bookwork = bookwork
        body.working_out_pdf = workingOutPdf
      }
      await api.startTasks(loginState.id, body)
      setTasksStarted(true)
    } catch {}
  }

  const saveSettings = async () => {
    if (!addedPlatform) return
    try {
      await api.patchPlatformSettings(addedPlatform, { min: minScore, max: maxScore, time_mode: timeMode })
    } catch {}
  }

  const createSchedules = async () => {
    if (schedDays.length === 0 || !addedAccountId) return
    for (const day of schedDays) {
      try {
        await api.createSchedule({ account_id: addedAccountId, day, hour: schedHour, minute: schedMinute })
      } catch {}
    }
  }

  const finish = async () => {
    try { localStorage.setItem(`summit-setup-${userId}`, "1") } catch {}
    onComplete()
  }

  const next = async () => {
    if (step === 2) await saveSettings()
    if (step === 3) await createSchedules()
    if (step === 4) { finish(); return }
    setStep(s => s + 1)
  }

  const sparxPlatform = ["maths", "reader", "science"].includes(platform)
  const canNext = () => {
    if (step === 1 && !accountAdded && !loggingIn) return !!platform && !!username && !!password && (!sparxPlatform || !!school)
    if (step === 1 && loggingIn) return false
    if (step === 1 && accountAdded && loginState?.tasks?.length && !tasksStarted && selected.size > 0) return true
    if (step === 1 && accountAdded) return true
    return true
  }

  const nextLabel = () => {
    if (step === 0) return "Get Started"
    if (step === 1 && !accountAdded) return "Sign In"
    if (step === 1 && accountAdded && loginState?.tasks?.length && !tasksStarted && selected.size > 0) {
      return "Start Tasks"
    }
    if (step === 4) return "Go to Dashboard"
    return "Continue"
  }

  const handleNext = async () => {
    if (step === 1 && !accountAdded) {
      startLogin()
      return
    }
    if (step === 1 && accountAdded && loginState?.tasks?.length && !tasksStarted && selected.size > 0) {
      await startTasks()
      return
    }
    next()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950 p-4">
      <div className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[600px] rounded-full bg-amber-500/[0.07] blur-[120px]" />

      <div className="relative w-full max-w-lg">
        {/* Progress */}
        {step > 0 && step < 4 && (
          <div className="mb-6 flex items-center gap-2">
            {STEPS.slice(1, 4).map((s, i) => (
              <div key={s} className="flex flex-1 items-center gap-2">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all ${
                  i + 1 < step ? "bg-amber-500 text-white" : i + 1 === step ? "bg-amber-500/20 text-amber-400 ring-2 ring-amber-500/40" : "bg-stone-800 text-stone-500"
                }`}>
                  {i + 1 < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </div>
                {i < 2 && <div className={`h-0.5 flex-1 rounded-full ${i + 1 < step ? "bg-amber-500" : "bg-stone-800"}`} />}
              </div>
            ))}
          </div>
        )}

        <div className="rounded-2xl border border-stone-800 bg-stone-900/80 backdrop-blur-sm p-6 sm:p-8">
          {/* Welcome */}
          {step === 0 && (
            <div className="text-center space-y-5">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-600/20 ring-1 ring-amber-500/20">
                <Mountain className="h-8 w-8 text-amber-500" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-stone-100">Welcome to Summit</h2>
                <p className="mt-2 text-sm text-stone-400">Let's get you set up in a few quick steps</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  { icon: BookOpen, label: "Add account" },
                  { icon: Sliders, label: "Configure" },
                  { icon: CalendarDays, label: "Schedule" },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="rounded-xl bg-stone-800/50 p-3">
                    <Icon className="mx-auto mb-1.5 h-5 w-5 text-amber-400" />
                    <div className="text-xs text-stone-400">{label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add Account */}
          {step === 1 && !accountAdded && !loggingIn && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-stone-100">Add Your First Account</h2>
                <p className="mt-1 text-sm text-stone-400">Connect a platform account to get started</p>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-300">Platform</label>
                <select value={platform} onChange={e => setPlatform(e.target.value)} className="input">
                  <option value="">Select platform…</option>
                  {platforms.map(p => <option key={p.platform} value={p.platform}>{stripBrand(p.platform_name)}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-300">Username</label>
                <input value={username} onChange={e => setUsername(e.target.value)} className="input" placeholder="Enter username…" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-300">Password</label>
                <div className="relative">
                  <input type={showPw ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} className="input pr-10" placeholder="Enter password…" />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300 transition-colors">
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                {["maths", "reader", "science"].includes(platform) ? (
                  <label className="mb-1 block text-sm font-medium text-stone-300">School <span className="text-amber-400">*</span></label>
                ) : (
                  <label className="mb-1 block text-sm font-medium text-stone-300">School <span className="text-stone-500">(optional)</span></label>
                )}
                <input value={school} onChange={e => setSchool(e.target.value)} className="input"
                  placeholder={["maths", "reader", "science"].includes(platform) ? "Required for Sparx login" : "Enter school…"} />
              </div>
              {loginError && <p className="text-sm text-red-400">{loginError}</p>}
            </div>
          )}

          {/* Logging in */}
          {step === 1 && loggingIn && (
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
              <div className="text-center">
                <p className="text-sm text-stone-300">{loginState?.step ?? "Signing in…"}</p>
                {loginState?.percent ? <p className="text-xs text-stone-500 mt-1">{loginState.percent}%</p> : null}
              </div>
            </div>
          )}

          {/* Account added — task selection */}
          {step === 1 && accountAdded && loginState && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20">
                  <Check className="h-4 w-4 text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-stone-100">Account Added</h2>
                  <p className="text-xs text-stone-400">{stripBrand(loginState.platform_name)} · {loginState.account?.name}</p>
                </div>
              </div>

              {loginState.tasks.length > 0 && !tasksStarted && (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-stone-300">Start some tasks now?</p>
                    <button onClick={() => {
                      if (selected.size === loginState.tasks.length) setSelected(new Set())
                      else setSelected(new Set(loginState.tasks.map(t => t.id)))
                    }} className="flex items-center gap-1 text-xs text-stone-400 hover:text-amber-400 transition-colors">
                      <CheckCheck className="h-3.5 w-3.5" />
                      {selected.size === loginState.tasks.length ? "Deselect all" : "Select all"}
                    </button>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-xl border border-stone-800 bg-stone-950 p-2">
                    {loginState.tasks.map((t: Task) => {
                      const checked = selected.has(t.id)
                      return (
                        <button key={t.id} onClick={() => {
                          const next = new Set(selected)
                          checked ? next.delete(t.id) : next.add(t.id)
                          setSelected(next)
                        }} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                          checked ? "bg-amber-500/10 text-amber-100" : "text-stone-300 hover:bg-stone-800"
                        }`}>
                          {checked ? <CheckSquare className="h-4 w-4 text-amber-400 shrink-0" /> : <Square className="h-4 w-4 text-stone-600 shrink-0" />}
                          <span className="truncate">{t.name}</span>
                        </button>
                      )
                    })}
                  </div>
                  {/* Bookwork for Sparx */}
                  {loginState.platform === "maths" && (
                    <div className="rounded-xl border border-stone-800 bg-stone-950 p-3 space-y-2">
                      <label className="text-xs font-medium text-stone-400">Bookwork Accuracy</label>
                      <div className="flex gap-2">
                        {([["high", "High"], ["medium", "Medium"], ["low", "Low"]] as const).map(([val, label]) => (
                          <button key={val} onClick={() => setBookwork(val)}
                            className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-all ${
                              bookwork === val ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30" : "bg-stone-800 text-stone-400"
                            }`}>{label}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {accountCount < 2 && (tasksStarted || !loginState?.tasks?.length) && (
                <button onClick={() => {
                  setAccountAdded(false)
                  setLoginState(null)
                  setLoginError("")
                  setPlatform("")
                  setUsername("")
                  setPassword("")
                  setSchool("")
                  setSelected(new Set())
                  setTasksStarted(false)
                }} className="w-full rounded-lg border border-dashed border-stone-700 py-2.5 text-sm text-stone-400 hover:border-amber-500/40 hover:text-amber-400 transition-colors">
                  + Add another account (optional)
                </button>
              )}
            </div>
          )}

          {/* Configure settings */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-stone-100">Score & Timing</h2>
                <p className="mt-1 text-sm text-stone-400">Set your preferred accuracy range and time mode</p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-stone-300">Target Score Range</label>
                <div className="rounded-xl bg-stone-800 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-2xl font-bold font-mono text-amber-400">{minScore}%</span>
                    <span className="text-xs text-stone-500">to</span>
                    <span className="text-2xl font-bold font-mono text-amber-400">{maxScore}%</span>
                  </div>
                  <div className="relative h-3 rounded-full bg-stone-700">
                    <div className="absolute h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all"
                      style={{ left: `${minScore}%`, width: `${maxScore - minScore}%` }} />
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-xs text-stone-400">Min</label>
                    <input type="range" min={0} max={100} value={minScore}
                      onChange={e => setMinScore(Math.min(+e.target.value, maxScore))} className="w-full" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-stone-400">Max</label>
                    <input type="range" min={0} max={100} value={maxScore}
                      onChange={e => setMaxScore(Math.max(+e.target.value, minScore))} className="w-full" />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-stone-300">Time Mode</label>
                <div className="flex gap-2">
                  {[["realistic", "Realistic"], ["fast", "Fast"], ["fixed", "Fixed"]].map(([val, label]) => (
                    <button key={val} onClick={() => setTimeMode(val)}
                      className={`flex-1 rounded-lg py-2.5 text-sm font-medium transition-all ${
                        timeMode === val ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30" : "bg-stone-800 text-stone-400 hover:text-stone-200"
                      }`}>{label}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Schedule */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-stone-100">Set a Schedule</h2>
                <p className="mt-1 text-sm text-stone-400">Automate tasks on specific days (optional)</p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-stone-300">Days</label>
                <div className="flex gap-1.5">
                  {DAYS.map((d, i) => (
                    <button key={d} onClick={() => setSchedDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])}
                      className={`flex-1 rounded-lg py-2.5 text-xs font-medium transition-all ${
                        schedDays.includes(d) ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30" : "bg-stone-800 text-stone-500 hover:text-stone-300"
                      }`}>{DAY_SHORT[i]}</button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-stone-300">Time</label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {[
                    { label: "Morning", h: 8, m: 0 },
                    { label: "After school", h: 16, m: 0 },
                    { label: "Evening", h: 18, m: 0 },
                    { label: "Night", h: 21, m: 0 },
                  ].map(p => (
                    <button key={p.label} onClick={() => { setSchedHour(p.h); setSchedMinute(p.m) }}
                      className={`rounded-lg px-3 py-1.5 text-xs transition-all ${
                        schedHour === p.h && schedMinute === p.m ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30" : "bg-stone-800 text-stone-500 hover:text-stone-300"
                      }`}>{p.label}</button>
                  ))}
                </div>
                <div className="flex gap-2 items-center">
                  <input type="number" min={0} max={23} value={schedHour} onChange={e => setSchedHour(+e.target.value)} className="input w-20" />
                  <span className="text-stone-500">:</span>
                  <input type="number" min={0} max={59} value={schedMinute} onChange={e => setSchedMinute(+e.target.value)} className="input w-20" />
                </div>
              </div>

              {schedDays.length === 0 && (
                <p className="text-xs text-stone-500">Select days to create a schedule, or skip this step</p>
              )}
            </div>
          )}

          {/* Done */}
          {step === 4 && (
            <div className="text-center space-y-5">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 ring-1 ring-emerald-500/20">
                <Rocket className="h-8 w-8 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-stone-100">You're All Set!</h2>
                <p className="mt-2 text-sm text-stone-400">Your account is configured and ready to go</p>
              </div>
              <div className="rounded-xl bg-stone-800/50 p-4 text-left space-y-2 text-sm">
                {accountAdded && (
                  <div className="flex items-center gap-2 text-stone-300">
                    <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                    Account added ({stripBrand(loginState?.platform_name ?? "")})
                  </div>
                )}
                <div className="flex items-center gap-2 text-stone-300">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                  Score range: {minScore}% – {maxScore}%
                </div>
                {schedDays.length > 0 && (
                  <div className="flex items-center gap-2 text-stone-300">
                    <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                    Schedule: {schedDays.map(d => d.charAt(0).toUpperCase() + d.slice(1, 3)).join(", ")} at {String(schedHour).padStart(2, "0")}:{String(schedMinute).padStart(2, "0")}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer buttons */}
        <div className="mt-4 flex items-center justify-between">
          <div>
            {step > 0 && step < 4 && !loggingIn && (
              <button onClick={() => setStep(s => s - 1)} className="flex items-center gap-1 text-sm text-stone-400 hover:text-stone-200 transition-colors">
                <ChevronLeft className="h-4 w-4" /> Back
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            {step > 0 && step < 4 && (
              <button onClick={() => setStep(s => s + 1)} className="text-xs text-stone-500 hover:text-stone-300 transition-colors">
                Skip
              </button>
            )}
            <button onClick={handleNext} disabled={!canNext()}
              className="btn-primary flex items-center gap-1.5">
              {nextLabel()}
              {step < 4 && <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
