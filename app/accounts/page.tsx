"use client"

import { useEffect, useState, useCallback } from "react"
import { useAuth } from "@/lib/auth"
import { Shell } from "@/components/shell"
import { Tabs } from "@/components/tabs"
import { api, stripBrand } from "@/lib/api"
import type { Account, Login, Task, Platform, Group } from "@/lib/types"
import { Plus, Trash2, Star, LogIn, Loader2, CheckSquare, Square, Users, Edit3, Settings2, FileText, CheckCheck, Search, Eye, EyeOff, Bell, Clock, Play } from "lucide-react"
import { useToast } from "@/components/toast"
import { useConfirm } from "@/components/confirm"

interface SlotInfo { accountSlots: number; scheduleSlots: number; jobSlots: number; accountsUsed: number; schedulesUsed: number; jobsUsedToday: number }

const PLATFORM_COLORS: Record<string, string> = {
  maths: "bg-blue-500/15 text-blue-300",
  reader: "bg-emerald-500/15 text-emerald-300",
  science: "bg-purple-500/15 text-purple-300",
  learning: "bg-amber-500/15 text-amber-300",
}

type View = "list" | "new-login" | "signing-in" | "pick-tasks" | "started"

export default function AccountsPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState("accounts")
  const [accounts, setAccounts] = useState<Account[]>([])
  const [platforms, setPlatforms] = useState<Platform[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [view, setView] = useState<View>("list")
  const [loginState, setLoginState] = useState<Login | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [editingAlias, setEditingAlias] = useState<string | null>(null)
  const [aliasValue, setAliasValue] = useState("")
  const [bookwork, setBookwork] = useState<"high" | "medium" | "low">("low")
  const [workingOutPdf, setWorkingOutPdf] = useState(false)
  const { toast } = useToast()
  const { confirm } = useConfirm()
  const [search, setSearch] = useState("")

  const [loading, setLoading] = useState(true)
  const [platform, setPlatform] = useState("")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [school, setSchool] = useState("")
  const [save, setSave] = useState(true)
  const [showPw, setShowPw] = useState(false)

  const [newGroupName, setNewGroupName] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [slots, setSlots] = useState<SlotInfo | null>(null)
  const [requestingSlot, setRequestingSlot] = useState(false)
  const [showAll, setShowAll] = useState(true)
  const [claimedIds, setClaimedIds] = useState<Set<string>>(new Set())
  const [batchSelected, setBatchSelected] = useState<Set<string>>(new Set())
  const [batchRunning, setBatchRunning] = useState(false)
  const [batchProgress, setBatchProgress] = useState("")

  const isAdmin = user?.role === "admin"

  const refresh = useCallback(async () => {
    if (!user) return
    try {
      const mine = isAdmin ? !showAll : false
      const [a, p, g, s, c] = await Promise.all([
        api.accounts(mine), api.platforms(), api.groups(),
        api.userSlots().catch(() => null),
        fetch("/api/claim-account").then(r => r.json()).catch(() => null),
      ])
      setAccounts(a.accounts ?? [])
      setPlatforms(p.platforms ?? [])
      setGroups(g.groups ?? [])
      if (s) setSlots(s as SlotInfo)
      if (c?.accountIds) setClaimedIds(new Set(c.accountIds))
    } catch {} finally { setLoading(false) }
  }, [user, showAll])

  useEffect(() => { refresh() }, [refresh])

  useEffect(() => {
    if (loading || accounts.length === 0) return
    const params = new URLSearchParams(window.location.search)
    const loginId = params.get("login")
    if (loginId && accounts.find(a => a.id === loginId)) {
      window.history.replaceState({}, "", "/accounts")
      startLogin(loginId)
    }
  }, [loading, accounts])

  useEffect(() => {
    const h = () => refresh()
    window.addEventListener("summit:refresh", h)
    return () => window.removeEventListener("summit:refresh", h)
  }, [refresh])

  const startLogin = async (accountId?: string) => {
    setView("signing-in")
    setSubmitting(true)
    try {
      const body = accountId
        ? { account_id: accountId }
        : { platform, username, password, school: school || undefined, save }
      const { id } = await api.login(body)
      pollLogin(id)
    } catch (e) {
      toast(e instanceof Error ? e.message : "Login failed", "error")
      setView("list")
    } finally {
      setSubmitting(false)
    }
  }

  const pollLogin = (id: string) => {
    const poll = async () => {
      const status = await api.loginStatus(id)
      setLoginState(status)
      if (status.status === "ready") {
        setView("pick-tasks")
        setSelected(new Set())
      } else if (status.error) {
        toast(status.error, "error")
        setView("list")
      } else {
        setTimeout(poll, 2000)
      }
    }
    poll()
  }

  const startTasks = async () => {
    if (!loginState || submitting) return
    const ids = Array.from(selected)
    if (ids.length === 0) return
    setSubmitting(true)
    try {
      const extras: Record<string, unknown> = {}
      if (loginState.platform === "maths") {
        extras.bookwork = bookwork
        extras.working_out_pdf = workingOutPdf
      }
      const results = await Promise.allSettled(
        ids.map(taskId => api.startTasks(loginState.id, { tasks: [taskId], ...extras }))
      )
      const ok = results.filter(r => r.status === "fulfilled").length
      const fail = results.length - ok
      toast(`Started ${ok} task${ok !== 1 ? "s" : ""}${fail ? `, ${fail} failed` : ""}`, ok > 0 ? "success" : "error")
      setView("list")
      setLoginState(null)
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to start tasks", "error")
    } finally {
      setSubmitting(false)
    }
  }

  const deleteAccount = async (acc: Account) => {
    const ok = await confirm({
      title: "Delete account",
      message: `Remove "${acc.alias || acc.name}" (${stripBrand(acc.platform_name)})? This can't be undone.`,
      confirm: "Delete",
      destructive: true,
    })
    if (!ok) return
    try {
      await api.deleteAccount(acc.id)
      toast("Account deleted", "success")
      refresh()
    } catch (e) { toast(e instanceof Error ? e.message : "Failed to delete", "error") }
  }

  const toggleClaim = async (acc: Account) => {
    const claiming = !claimedIds.has(acc.id)
    try {
      await fetch("/api/claim-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: acc.id, claim: claiming }),
      })
      setClaimedIds(prev => {
        const next = new Set(prev)
        claiming ? next.add(acc.id) : next.delete(acc.id)
        return next
      })
      toast(claiming ? "Account claimed" : "Account unclaimed", "success")
    } catch { toast("Failed to update", "error") }
  }

  const toggleFav = async (acc: Account) => {
    try { await api.patchAccount(acc.id, { favourite: !acc.favourite }); refresh() }
    catch { toast("Failed to update favourite", "error") }
  }

  const saveAlias = async (id: string) => {
    try { await api.patchAccount(id, { alias: aliasValue || null }); setEditingAlias(null); refresh() }
    catch { toast("Failed to save alias", "error") }
  }

  const createGroup = async () => {
    if (!newGroupName.trim()) return
    try {
      await api.createGroup({ name: newGroupName.trim() })
      setNewGroupName("")
      toast("Group created", "success")
      refresh()
    } catch (e) { toast(e instanceof Error ? e.message : "Failed to create group", "error") }
  }

  const removeGroup = async (g: Group) => {
    const ok = await confirm({
      title: "Delete group",
      message: `Delete "${g.name}"? Accounts in it won't be deleted.`,
      confirm: "Delete",
      destructive: true,
    })
    if (!ok) return
    await api.deleteGroup(g.id)
    toast("Group deleted", "success")
    refresh()
  }

  const requestMoreSlots = async () => {
    setRequestingSlot(true)
    try {
      await api.requestSlot("account")
      toast("Slot request sent to admin", "success")
    } catch (e) {
      toast(e instanceof Error && e.message.includes("409") ? "Request already pending" : "Failed to send request", "error")
    } finally { setRequestingSlot(false) }
  }

  const toggleBatch = (id: string) => {
    setBatchSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const selectAllBatch = () => {
    if (batchSelected.size === filteredAccounts.length) {
      setBatchSelected(new Set())
    } else {
      setBatchSelected(new Set(filteredAccounts.map(a => a.id)))
    }
  }

  const startBatch = async () => {
    if (batchSelected.size === 0 || batchRunning) return
    const go = await confirm({
      title: "Batch start",
      message: `Sign in and start all tasks on ${batchSelected.size} account${batchSelected.size !== 1 ? "s" : ""}?`,
      confirm: "Start all",
    })
    if (!go) return
    setBatchRunning(true)
    const ids = Array.from(batchSelected)
    setBatchProgress(`Starting ${ids.length} accounts…`)
    const results = await Promise.allSettled(ids.map(async (accId) => {
      const { id } = await api.login({ account_id: accId })
      const status = await new Promise<Login>((resolve) => {
        const poll = async () => {
          const s = await api.loginStatus(id)
          if (s.status === "ready" || s.error) resolve(s)
          else setTimeout(poll, 2000)
        }
        poll()
      })
      if (status.error || status.tasks.length === 0) throw new Error("no tasks")
      await Promise.allSettled(
        status.tasks.map((t: Task) => api.startTasks(status.id, { tasks: [t.id] }))
      )
    }))
    const ok = results.filter(r => r.status === "fulfilled").length
    const fail = results.length - ok
    setBatchRunning(false)
    setBatchProgress("")
    setBatchSelected(new Set())
    toast(`Batch: ${ok} started${fail ? `, ${fail} failed` : ""}`, ok > 0 ? "success" : "error")
    refresh()
  }

  const atAccountLimit = slots && slots.accountsUsed >= slots.accountSlots

  const filteredAccounts = accounts.filter(acc => {
    if (!search) return true
    const q = search.toLowerCase()
    return (acc.alias || acc.name).toLowerCase().includes(q) || acc.platform_name.toLowerCase().includes(q)
  })

  const groupedByPlatform = filteredAccounts.reduce<Record<string, Account[]>>((acc, item) => {
    const key = item.platform_name
    ;(acc[key] ??= []).push(item)
    return acc
  }, {})

  if (view === "new-login") {
    return (
      <Shell>
        <h1 className="mb-6 text-xl font-bold">New Login</h1>
        <div className="max-w-md space-y-4">
          <Field label="Platform">
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="input">
              <option value="">Select…</option>
              {platforms.map((p) => (
                <option key={p.platform} value={p.platform}>{stripBrand(p.platform_name)}</option>
              ))}
            </select>
          </Field>
          <Field label="Username">
            <input value={username} onChange={(e) => setUsername(e.target.value)} className="input" />
          </Field>
          <Field label="Password">
            <div className="relative">
              <input type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} className="input pr-10" />
              <button type="button" onClick={() => setShowPw(!showPw)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300 transition-colors">
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          <Field label={["maths", "reader", "science"].includes(platform) ? "School *" : "School (optional)"}>
            <input value={school} onChange={(e) => setSchool(e.target.value)} className="input"
              placeholder={["maths", "reader", "science"].includes(platform) ? "Required for Sparx login" : ""} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-stone-300">
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />
            Save account
          </label>
          <div className="flex gap-2">
            <button onClick={() => startLogin()} disabled={submitting || !platform || !username || !password || (["maths", "reader", "science"].includes(platform) && !school)} className="btn-primary">
              {submitting ? "Signing in…" : "Sign in"}
            </button>
            <button onClick={() => setView("list")} className="btn-secondary">Cancel</button>
          </div>
        </div>
      </Shell>
    )
  }

  if (view === "signing-in") {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center gap-4 py-20">
          <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
          <div className="text-sm text-stone-400">
            {loginState?.step ?? "Signing in…"} {loginState?.percent ? `(${loginState.percent}%)` : ""}
          </div>
        </div>
      </Shell>
    )
  }

  if (view === "pick-tasks" && loginState) {
    return (
      <Shell>
        <h1 className="mb-4 text-xl font-bold">Select Tasks</h1>
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-stone-400">
            {stripBrand(loginState.platform_name)} · {loginState.account?.name}
          </p>
          {loginState.tasks.length > 0 && (
            <button onClick={() => {
              if (selected.size === loginState.tasks.length) setSelected(new Set())
              else setSelected(new Set(loginState.tasks.map(t => t.id)))
            }} className="flex items-center gap-1.5 text-xs text-stone-400 hover:text-amber-400 transition-colors">
              <CheckCheck className="h-3.5 w-3.5" />
              {selected.size === loginState.tasks.length ? "Deselect all" : "Select all"}
            </button>
          )}
        </div>
        {loginState.tasks.length === 0 ? (
          <p className="text-sm text-stone-500">No tasks available</p>
        ) : (
          <div className="space-y-2">
            {loginState.tasks.map((t: Task) => {
              const checked = selected.has(t.id)
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    const next = new Set(selected)
                    checked ? next.delete(t.id) : next.add(t.id)
                    setSelected(next)
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                    checked ? "border-amber-500 bg-amber-500/10" : "border-stone-800 bg-stone-900 hover:border-stone-700"
                  }`}
                >
                  {checked ? <CheckSquare className="h-4 w-4 text-amber-400" /> : <Square className="h-4 w-4 text-stone-500" />}
                  <div className="flex-1">
                    <div className="text-sm font-medium">{t.name}</div>
                    <div className="text-xs text-stone-400">
                      {t.done ? "Done" : t.due ? `Due ${new Date(t.due).toLocaleDateString()}` : "No due date"}
                      {t.percent != null && ` · ${t.percent}%`}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
        {/* Sparx Maths options */}
        {loginState.platform === "maths" && (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-stone-800 bg-stone-900 p-4 space-y-3">
              <div>
                <label className="mb-2 block text-sm font-medium text-stone-300">Bookwork Accuracy</label>
                <p className="mb-2 text-xs text-stone-500">How many bookwork checks it gets right</p>
                <div className="flex gap-2">
                  {([["high", "High", "bg-emerald-500"], ["medium", "Medium", "bg-amber-500"], ["low", "Low", "bg-red-500"]] as const).map(([val, label, dot]) => (
                    <button key={val} onClick={() => setBookwork(val)}
                      className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                        bookwork === val
                          ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                          : "bg-stone-800 text-stone-400 hover:text-stone-200"
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-stone-800 pt-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-stone-400" />
                  <div>
                    <div className="text-sm text-stone-200">Working Out in PDF</div>
                    <div className="text-xs text-stone-500">Adds working out to your answers PDF</div>
                  </div>
                </div>
                <button onClick={() => setWorkingOutPdf(!workingOutPdf)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${workingOutPdf ? "bg-amber-600" : "bg-stone-700"}`}>
                  <span className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-white transition-transform ${workingOutPdf ? "translate-x-5" : ""}`} />
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <button onClick={startTasks} disabled={submitting || selected.size === 0} className="btn-primary">
            {submitting ? "Starting…" : `Start ${selected.size} task${selected.size !== 1 ? "s" : ""}`}
          </button>
          <button onClick={() => { setView("list"); setLoginState(null) }} className="btn-secondary">Cancel</button>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Accounts</h1>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button onClick={() => setShowAll(!showAll)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                showAll ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30" : "bg-stone-800 text-stone-400 hover:text-stone-200"
              }`}>
              <Users className="h-3.5 w-3.5" />
              {showAll ? "All accounts" : "My accounts"}
            </button>
          )}
          <button onClick={() => { setView("new-login"); setPlatform(""); setUsername(""); setPassword(""); setSchool("") }}
            disabled={!!atAccountLimit}
            className="btn-primary flex items-center gap-1.5 text-sm disabled:opacity-50">
            <Plus className="h-4 w-4" /> Add account
          </button>
        </div>
      </div>

      {slots && (
        <div className="mb-4 flex flex-wrap gap-2">
          <div className={`flex flex-1 items-center justify-between rounded-lg border px-3 py-2 text-xs ${
            atAccountLimit ? "border-amber-500/30 bg-amber-500/5" : "border-stone-800 bg-stone-900"
          }`}>
            <span className="text-stone-400">
              {slots.accountsUsed}/{slots.accountSlots} account slot{slots.accountSlots !== 1 ? "s" : ""}
            </span>
            {atAccountLimit && user?.role !== "admin" && (
              <button onClick={requestMoreSlots} disabled={requestingSlot} className="flex items-center gap-1 text-amber-400 hover:text-amber-300 transition-colors">
                <Bell className="h-3 w-3" /> {requestingSlot ? "Sending…" : "Request more"}
              </button>
            )}
          </div>
          <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
            slots.jobsUsedToday >= slots.jobSlots ? "border-red-500/30 bg-red-500/5" : "border-stone-800 bg-stone-900"
          }`}>
            <span className={slots.jobsUsedToday >= slots.jobSlots ? "text-red-400" : "text-stone-400"}>
              {slots.jobsUsedToday}/{slots.jobSlots} tasks today
            </span>
          </div>
        </div>
      )}

      <Tabs
        tabs={[
          { id: "accounts", label: "Accounts", icon: <LogIn className="h-4 w-4" /> },
          { id: "groups", label: "Groups", icon: <Users className="h-4 w-4" /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "accounts" && loading && (
        <div className="space-y-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900 p-4">
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 rounded skeleton" />
                <div className="h-3 w-20 rounded skeleton" />
              </div>
              <div className="flex gap-2">
                {[1, 2, 3, 4].map(j => <div key={j} className="h-7 w-7 rounded-lg skeleton" />)}
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === "accounts" && !loading && (
        accounts.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <Users className="h-10 w-10 text-stone-700" />
            <div>
              <p className="font-medium text-stone-400">No saved accounts</p>
              <p className="text-sm text-stone-600">Add an account to get started</p>
            </div>
            <button onClick={() => { setView("new-login"); setPlatform(""); setUsername(""); setPassword(""); setSchool("") }} className="btn-primary flex items-center gap-1.5 text-sm">
              <Plus className="h-4 w-4" /> Add account
            </button>
          </div>
        ) : (
          <>
            {accounts.length > 3 && (
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500" />
                <input value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search accounts…" className="input pl-9 w-full" />
              </div>
            )}
            <div className="space-y-4">
              {Object.entries(groupedByPlatform).map(([platformName, accs]) => (
                <div key={platformName}>
                  {Object.keys(groupedByPlatform).length > 1 && (
                    <div className="mb-2 flex items-center gap-2">
                      <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${PLATFORM_COLORS[accs[0].platform] ?? "bg-stone-700 text-stone-300"}`}>
                        {stripBrand(platformName)}
                      </span>
                      {(() => {
                        const p = platforms.find(p => p.platform === accs[0].platform)
                        const ok = p?.status === "online"
                        return p ? (
                          <span className={`flex items-center gap-1 text-[10px] ${ok ? "text-emerald-500" : "text-red-400"}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-500" : "bg-red-500 animate-pulse"}`} />
                            {p.status}
                          </span>
                        ) : null
                      })()}
                      <span className="text-xs text-stone-600">{accs.length} account{accs.length !== 1 ? "s" : ""}</span>
                    </div>
                  )}
                  <div className="space-y-2">
                    {accs.map((acc) => (
                      <div key={acc.id} className={`rounded-xl border p-4 transition-all ${
                        batchSelected.has(acc.id) ? "border-amber-500/40 bg-amber-500/5" : "border-stone-800 bg-stone-900"
                      }`}>
                        <div className="flex items-center gap-3">
                          <button onClick={() => toggleBatch(acc.id)} aria-label={batchSelected.has(acc.id) ? `Deselect ${acc.alias || acc.name}` : `Select ${acc.alias || acc.name}`} className="shrink-0">
                            {batchSelected.has(acc.id)
                              ? <CheckSquare className="h-4 w-4 text-amber-400" />
                              : <Square className="h-4 w-4 text-stone-600 hover:text-stone-400" />}
                          </button>
                          <div className="flex-1 min-w-0">
                            {editingAlias === acc.id ? (
                              <div className="flex items-center gap-2">
                                <input value={aliasValue} onChange={(e) => setAliasValue(e.target.value)}
                                  onKeyDown={(e) => e.key === "Enter" && saveAlias(acc.id)}
                                  placeholder={acc.name} autoFocus className="input py-1 text-sm" />
                                <button onClick={() => saveAlias(acc.id)} className="text-xs text-amber-400 hover:text-amber-300">Save</button>
                                <button onClick={() => setEditingAlias(null)} className="text-xs text-stone-500 hover:text-stone-300">×</button>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium truncate">{acc.alias || acc.name}</span>
                                  <button onClick={() => { setEditingAlias(acc.id); setAliasValue(acc.alias || "") }}
                                    className="p-0.5 text-stone-600 hover:text-stone-300">
                                    <Edit3 className="h-3 w-3" />
                                  </button>
                                </div>
                                {Object.keys(groupedByPlatform).length <= 1 && (
                                  <div className="mt-0.5">
                                    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${PLATFORM_COLORS[acc.platform] ?? "bg-stone-700 text-stone-300"}`}>
                                      {stripBrand(acc.platform_name)}
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                          <button onClick={() => toggleFav(acc)} title="Favourite" className="shrink-0 p-1.5 text-stone-400 hover:text-amber-400">
                            <Star className={`h-4 w-4 ${acc.favourite ? "fill-amber-400 text-amber-400" : ""}`} />
                          </button>
                          <button onClick={() => startLogin(acc.id)} title="Sign in" className="shrink-0 p-1.5 text-stone-400 hover:text-amber-400">
                            <LogIn className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="mt-2 flex items-center gap-1 ml-9 flex-wrap">
                          {isAdmin && showAll && (
                            <button onClick={() => toggleClaim(acc)} title={claimedIds.has(acc.id) ? "Unclaim" : "Claim as mine"}
                              className={`p-1 rounded transition-colors ${claimedIds.has(acc.id) ? "text-emerald-400 hover:text-emerald-300" : "text-stone-600 hover:text-stone-300"}`}>
                              <CheckSquare className={`h-3.5 w-3.5 ${claimedIds.has(acc.id) ? "" : "opacity-50"}`} />
                            </button>
                          )}
                          <a href={`/history?platform=${encodeURIComponent(acc.platform_name)}`} title="History" className="p-1 rounded text-stone-500 hover:text-amber-400 transition-colors">
                            <Clock className="h-3.5 w-3.5" />
                          </a>
                          <a href={`/settings?tab=platforms&p=${acc.platform}`} title="Settings" className="p-1 rounded text-stone-500 hover:text-amber-400 transition-colors">
                            <Settings2 className="h-3.5 w-3.5" />
                          </a>
                          <button onClick={() => deleteAccount(acc)} title="Delete" className="p-1 rounded text-stone-500 hover:text-red-400 transition-colors">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {filteredAccounts.length === 0 && search && (
                <p className="text-sm text-stone-500">No accounts match "{search}"</p>
              )}
            </div>
          </>
        )
      )}

      {/* Batch action bar */}
      {batchSelected.size > 0 && tab === "accounts" && (
        <div className="fixed bottom-20 left-1/2 z-20 -translate-x-1/2 flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-stone-900/95 backdrop-blur-xl px-5 py-3 shadow-2xl md:bottom-8">
          {batchRunning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
              <span className="text-sm text-stone-300">{batchProgress}</span>
            </>
          ) : (
            <>
              <span className="text-sm text-stone-300">{batchSelected.size} selected</span>
              <button onClick={selectAllBatch} className="text-xs text-amber-400 hover:text-amber-300">
                {batchSelected.size === filteredAccounts.length ? "Deselect all" : "Select all"}
              </button>
              <button onClick={startBatch} className="btn-primary flex items-center gap-1.5 text-sm py-2 px-4">
                <Play className="h-3.5 w-3.5" /> Start all
              </button>
              <button onClick={() => setBatchSelected(new Set())} className="text-xs text-stone-500 hover:text-stone-300">Clear</button>
            </>
          )}
        </div>
      )}

      {tab === "groups" && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createGroup()}
              placeholder="New group name…" className="input flex-1" />
            <button onClick={createGroup} disabled={!newGroupName.trim()} className="btn-primary">Create</button>
          </div>
          {groups.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Users className="h-8 w-8 text-stone-700" />
              <p className="text-sm text-stone-500">No groups yet</p>
              <p className="text-xs text-stone-600">Groups let you organise accounts together</p>
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.id} className="rounded-xl border border-stone-800 bg-stone-900 p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-stone-200">{g.name}</h3>
                  <button onClick={() => removeGroup(g)} className="text-xs text-stone-500 hover:text-red-400">Delete</button>
                </div>
                {g.accounts.length === 0 ? (
                  <p className="text-xs text-stone-600">No accounts in this group</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {g.accounts.map((a) => (
                      <span key={a.id} className="rounded-lg bg-stone-800 px-2.5 py-1 text-xs text-stone-300">
                        {a.alias || a.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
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
