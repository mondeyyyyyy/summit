"use client"

import { useEffect, useState, useCallback } from "react"
import { useAuth } from "@/lib/auth"
import { Shell } from "@/components/shell"
import { Trash2, Shield, Users, Search, Activity, Zap, Hash, Key, Plus, Minus, Bell, Check, X, KeyRound } from "lucide-react"
import { useToast } from "@/components/toast"
import { useConfirm } from "@/components/confirm"
import { api } from "@/lib/api"
import type { User } from "@/lib/types"

interface SummitUser {
  id: string
  username: string
  role: "admin" | "user"
  platforms: string[]
  scheduleIds: string[]
  createdAt: string
  accountSlots: number
  scheduleSlots: number
  jobSlots: number
}

interface SlotRequest {
  userId: string
  username: string
  type: "account" | "schedule" | "job"
  requestedAt: string
}

const SPARX = new Set(["maths", "reader", "science"])
function countAccounts(platforms: string[]) {
  let n = 0, sparx = false
  for (const p of platforms) { if (SPARX.has(p)) sparx = true; else n++ }
  return n + (sparx ? 1 : 0)
}

export default function AdminPage() {
  const { user } = useAuth()
  const [users, setUsers] = useState<SummitUser[]>([])
  const [apiStats, setApiStats] = useState<User | null>(null)
  const [slotRequests, setSlotRequests] = useState<SlotRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const { toast } = useToast()
  const { confirm } = useConfirm()

  const refresh = useCallback(async () => {
    const [res, stats, slotsRes] = await Promise.all([
      fetch("/api/admin/users"),
      api.me().catch(() => null),
      fetch("/api/slots").then(r => r.ok ? r.json() : null).catch(() => null),
    ])
    if (!res.ok) { setError("Not authorized"); setLoading(false); return }
    setUsers(await res.json())
    if (stats) setApiStats(stats)
    if (slotsRes?.requests) setSlotRequests(slotsRes.requests)
    setLoading(false)
  }, [])

  useEffect(() => { refresh() }, [refresh])


  const toggleRole = async (u: SummitUser) => {
    const newRole = u.role === "admin" ? "user" : "admin"
    const ok = await confirm({
      title: `${newRole === "admin" ? "Promote" : "Demote"} user`,
      message: `Make "${u.username}" ${newRole === "admin" ? "an admin" : "a regular user"}?`,
      confirm: newRole === "admin" ? "Promote" : "Demote",
    })
    if (!ok) return
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, role: newRole }),
    })
    if (res.ok) { toast(`${u.username} is now ${newRole}`, "success"); refresh() }
    else toast("Failed to update role", "error")
  }

  const remove = async (id: string, name: string) => {
    const ok = await confirm({
      title: "Delete user",
      message: `Delete "${name}"? Their accounts and schedules will be unlinked. This cannot be undone.`,
      confirm: "Delete",
      destructive: true,
    })
    if (!ok) return
    const res = await fetch("/api/admin/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    })
    if (res.ok) { toast("User deleted", "success"); refresh() }
    else toast("Failed to delete user", "error")
  }

  const [resetTarget, setResetTarget] = useState<SummitUser | null>(null)
  const [resetPwValue, setResetPwValue] = useState("")

  const submitResetPw = async () => {
    if (!resetTarget || resetPwValue.length < 6) { toast("Password must be at least 6 characters", "error"); return }
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: resetTarget.id, resetPassword: resetPwValue }),
    })
    if (res.ok) { toast(`Password reset for ${resetTarget.username}`, "success"); setResetTarget(null); setResetPwValue("") }
    else toast("Failed to reset password", "error")
  }

  const adjustSlots = async (u: SummitUser, type: "account" | "schedule" | "job", delta: number) => {
    const current = type === "account" ? u.accountSlots : type === "schedule" ? u.scheduleSlots : u.jobSlots
    const next = Math.max(0, current + delta)
    if (next === current) return
    const key = type === "account" ? "accountSlots" : type === "schedule" ? "scheduleSlots" : "jobSlots"
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, [key]: next }),
    })
    if (res.ok) { toast(`${u.username}: ${type} slots → ${next}`, "success"); refresh() }
    else toast("Failed to update slots", "error")
  }

  const approveRequest = async (req: SlotRequest) => {
    const target = users.find(u => u.id === req.userId)
    if (!target) return
    const body: Record<string, unknown> = { id: req.userId, clearRequest: req.type }
    if (req.type === "account") body.accountSlots = target.accountSlots + 1
    else if (req.type === "schedule") body.scheduleSlots = target.scheduleSlots + 2
    else body.jobSlots = target.jobSlots + 3
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (res.ok) {
      toast(`Granted ${req.username} +${req.type === "account" ? "1 account slot" : "2 schedule slots"}`, "success")
      refresh()
    } else toast("Failed to grant slots", "error")
  }

  const dismissRequest = async (req: SlotRequest) => {
    const target = users.find(u => u.id === req.userId)
    if (!target) return
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: req.userId, clearRequest: req.type, accountSlots: target.accountSlots, scheduleSlots: target.scheduleSlots }),
    })
    if (res.ok) { toast(`Dismissed ${req.username}'s request`, "success"); refresh() }
  }

  if (user?.role !== "admin") {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 py-20 text-stone-500">
          <Shield className="h-10 w-10" />
          <p>Admin access required</p>
        </div>
      </Shell>
    )
  }

  const filtered = search
    ? users.filter(u => u.username.toLowerCase().includes(search.toLowerCase()))
    : users

  return (
    <Shell>
      <div className="mb-6 flex items-center gap-3">
        <Users className="h-6 w-6 text-amber-500" />
        <h1 className="text-xl font-bold">User Management</h1>
        <span className="rounded-full bg-stone-800 px-2.5 py-0.5 text-xs font-medium text-stone-400">
          {users.length} user{users.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* API Usage Stats */}
      {apiStats && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { Icon: Zap, label: "Plan", value: apiStats.rank, color: "text-amber-400" },
            { Icon: Hash, label: "Jobs today", value: `${apiStats.jobs_today} / ${apiStats.limits.jobs_per_day}`, color: "text-emerald-400" },
            { Icon: Activity, label: "Rate limit", value: `${apiStats.limits.requests_per_minute}/min`, color: "text-sky-400" },
            { Icon: Key, label: "API keys", value: `${apiStats.limits.keys} max`, color: "text-violet-400" },
          ].map(({ Icon, label, value, color }) => (
            <div key={label} className="rounded-xl border border-stone-800 bg-stone-900 p-4">
              <div className="flex items-center gap-2 mb-1">
                <Icon className={`h-4 w-4 ${color}`} />
                <span className="text-xs font-medium text-stone-500">{label}</span>
              </div>
              <div className="text-sm font-bold capitalize text-stone-200">{value}</div>
            </div>
          ))}
        </div>
      )}

      {slotRequests.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <div className="flex items-center gap-2 mb-3">
            <Bell className="h-4 w-4 text-amber-400" />
            <span className="text-sm font-semibold text-amber-400">
              {slotRequests.length} slot request{slotRequests.length !== 1 ? "s" : ""}
            </span>
          </div>
          <div className="space-y-2">
            {slotRequests.map((r, i) => (
              <div key={i} className="flex items-center gap-3 rounded-lg bg-stone-900/50 px-3 py-2">
                <span className="flex-1 text-sm text-stone-300">
                  <span className="font-medium">{r.username}</span> wants more{" "}
                  <span className="text-amber-400">{r.type} slots</span>
                  {r.type === "account" ? " (+1 account)" : r.type === "schedule" ? " (+2 schedules)" : " (+3 daily tasks)"}
                </span>
                <button onClick={() => approveRequest(r)} title="Grant" className="rounded-lg p-1.5 text-emerald-500 hover:bg-emerald-500/10 transition-colors">
                  <Check className="h-4 w-4" />
                </button>
                <button onClick={() => dismissRequest(r)} title="Dismiss" className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-800 transition-colors">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      {users.length > 3 && (
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users…" className="input pl-9" />
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="flex items-center gap-4 rounded-xl border border-stone-800 bg-stone-900 p-4 animate-pulse">
              <div className="h-10 w-10 rounded-full bg-stone-800" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-24 rounded bg-stone-800" />
                <div className="h-3 w-48 rounded bg-stone-800" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((u) => (
            <div key={u.id} className="flex items-center gap-4 rounded-xl border border-stone-800 bg-stone-900 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-800 text-sm font-bold text-stone-300">
                {u.username.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{u.username}</span>
                  {u.role === "admin" && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                      admin
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-xs text-stone-500">
                  Joined {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-xs">
                  <span className="text-stone-500">
                    {countAccounts(u.platforms)}/{u.accountSlots} accounts
                  </span>
                  <span className="flex items-center gap-0.5">
                    <button onClick={() => adjustSlots(u, "account", -1)} className="rounded p-0.5 text-stone-600 hover:text-stone-300 hover:bg-stone-800 transition-colors" title="Remove account slot"><Minus className="h-3 w-3" /></button>
                    <button onClick={() => adjustSlots(u, "account", 1)} className="rounded p-0.5 text-stone-600 hover:text-stone-300 hover:bg-stone-800 transition-colors" title="Add account slot"><Plus className="h-3 w-3" /></button>
                  </span>
                  <span className="text-stone-700">·</span>
                  <span className="text-stone-500">
                    {u.scheduleIds.length}/{u.scheduleSlots} schedules
                  </span>
                  <span className="flex items-center gap-0.5">
                    <button onClick={() => adjustSlots(u, "schedule", -1)} className="rounded p-0.5 text-stone-600 hover:text-stone-300 hover:bg-stone-800 transition-colors" title="Remove schedule slot"><Minus className="h-3 w-3" /></button>
                    <button onClick={() => adjustSlots(u, "schedule", 1)} className="rounded p-0.5 text-stone-600 hover:text-stone-300 hover:bg-stone-800 transition-colors" title="Add schedule slot"><Plus className="h-3 w-3" /></button>
                  </span>
                  <span className="text-stone-700">·</span>
                  <span className="text-stone-500">
                    {u.jobSlots}/day tasks
                  </span>
                  <span className="flex items-center gap-0.5">
                    <button onClick={() => adjustSlots(u, "job", -1)} className="rounded p-0.5 text-stone-600 hover:text-stone-300 hover:bg-stone-800 transition-colors" title="Remove job slot"><Minus className="h-3 w-3" /></button>
                    <button onClick={() => adjustSlots(u, "job", 1)} className="rounded p-0.5 text-stone-600 hover:text-stone-300 hover:bg-stone-800 transition-colors" title="Add job slot"><Plus className="h-3 w-3" /></button>
                  </span>
                </div>
              </div>
              {u.id !== user?.id && (
                <div className="flex gap-0.5">
                  <button
                    onClick={() => { setResetTarget(u); setResetPwValue("") }}
                    title="Reset password"
                    className="rounded-lg p-2 text-stone-500 hover:bg-stone-800 hover:text-sky-400 transition-colors"
                  >
                    <KeyRound className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => toggleRole(u)}
                    title={u.role === "admin" ? "Demote to user" : "Promote to admin"}
                    className="rounded-lg p-2 text-stone-500 hover:bg-stone-800 hover:text-amber-400 transition-colors"
                  >
                    <Shield className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => remove(u.id, u.username)}
                    title="Delete user"
                    className="rounded-lg p-2 text-stone-500 hover:bg-stone-800 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
          {filtered.length === 0 && search && (
            <p className="text-sm text-stone-500">No users match "{search}"</p>
          )}
        </div>
      )}
      {resetTarget && (
        <>
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={() => setResetTarget(null)} />
          <div className="fixed left-1/2 top-1/2 z-50 w-80 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-stone-800 bg-stone-900 p-6 shadow-2xl">
            <h3 className="mb-1 text-sm font-bold text-stone-200">Reset Password</h3>
            <p className="mb-4 text-xs text-stone-500">New password for <span className="text-stone-300">{resetTarget.username}</span></p>
            <input type="password" value={resetPwValue} onChange={(e) => setResetPwValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitResetPw()}
              placeholder="Min 6 characters…" autoFocus className="input mb-4" />
            <div className="flex gap-2">
              <button onClick={submitResetPw} disabled={resetPwValue.length < 6} className="btn-primary flex-1 disabled:opacity-50">Reset</button>
              <button onClick={() => setResetTarget(null)} className="btn-secondary flex-1">Cancel</button>
            </div>
          </div>
        </>
      )}
    </Shell>
  )
}
