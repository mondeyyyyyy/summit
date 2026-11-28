"use client"

import { useEffect, useState, useCallback } from "react"
import { useAuth } from "@/lib/auth"
import { Shell } from "@/components/shell"
import { api, stripBrand } from "@/lib/api"
import type { User, Slot } from "@/lib/types"
import { Crown, Zap, Hash, Clock, Key, Server, CheckCircle2, XCircle } from "lucide-react"

const PLAN_FEATURES = [
  { label: "Concurrent jobs", free: "1", premium: "5" },
  { label: "Jobs per day", free: "10", premium: "50" },
  { label: "Rate limit", free: "10 req/min", premium: "60 req/min" },
  { label: "API keys", free: "1", premium: "5" },
  { label: "Priority queue", free: false, premium: true },
  { label: "Schedule overrides", free: false, premium: true },
  { label: "Working out PDF", free: false, premium: true },
]

export default function PlansPage() {
  const { user: me } = useAuth()
  const [senai, setSenai] = useState<User | null>(null)
  const [slots, setSlots] = useState<{ per_platform: number; total_jobs: number; platforms: Slot[] } | null>(null)

  const refresh = useCallback(async () => {
    if (!me) return
    const [u, s] = await Promise.all([api.me(), api.slots()])
    setSenai(u)
    setSlots(s)
  }, [me])

  useEffect(() => { refresh() }, [refresh])


  const jobPct = senai ? Math.min((senai.jobs_today / senai.limits.jobs_per_day) * 100, 100) : 0

  return (
    <Shell>
      <h1 className="mb-6 text-xl font-bold">Plans & Usage</h1>

      {!senai && (
        <div className="space-y-6 animate-pulse">
          <div className="rounded-2xl border border-stone-800 bg-stone-900/50 p-6">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-stone-800" />
              <div className="space-y-2">
                <div className="h-5 w-24 rounded bg-stone-800" />
                <div className="h-3 w-40 rounded bg-stone-800" />
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="rounded-2xl border border-stone-800 bg-stone-900/50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="h-4 w-4 rounded bg-stone-800" />
                  <div className="h-3 w-16 rounded bg-stone-800" />
                </div>
                <div className="h-5 w-20 rounded bg-stone-800" />
              </div>
            ))}
          </div>
        </div>
      )}

      {senai && (
        <>
          {/* Usage meters */}
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <UsageMeter
              icon={Hash} label="Jobs today"
              value={senai.jobs_today} max={senai.limits.jobs_per_day}
              color="amber"
            />
            <UsageMeter
              icon={Zap} label="Rate limit"
              value={senai.limits.requests_per_minute} max={senai.limits.requests_per_minute}
              suffix="/min" color="emerald" full
            />
            <UsageMeter
              icon={Key} label="API keys"
              value={senai.limits.keys} max={senai.limits.keys}
              suffix=" max" color="sky" full
            />
            <UsageMeter
              icon={Server} label="Slots/platform"
              value={slots?.per_platform ?? 0} max={slots?.per_platform ?? 0}
              suffix=" each" color="violet" full
            />
          </div>

          {/* Daily usage bar */}
          <div className="mb-8 rounded-xl border border-stone-800 bg-stone-900 p-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-stone-300">Daily job usage</span>
              <span className="text-sm font-mono text-stone-400">
                {senai.jobs_today} / {senai.limits.jobs_per_day}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-stone-800">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  jobPct > 80 ? "bg-gradient-to-r from-red-500 to-orange-500" : "bg-gradient-to-r from-amber-500 to-orange-500"
                }`}
                style={{ width: `${jobPct}%` }}
              />
            </div>
            {jobPct > 80 && (
              <p className="mt-2 text-xs text-amber-400">Approaching daily limit</p>
            )}
          </div>
        </>
      )}

      {/* Feature comparison */}
      <div className="mb-8">
        <h2 className="mb-4 text-lg font-semibold text-stone-200">Plan Features</h2>
        <div className="overflow-hidden rounded-xl border border-stone-800">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-800 bg-stone-900/50">
                <th className="px-4 py-3 text-left font-medium text-stone-400">Feature</th>
                <th className="px-4 py-3 text-center font-medium text-stone-400">Free</th>
                <th className="px-4 py-3 text-center font-medium text-amber-400">Premium</th>
              </tr>
            </thead>
            <tbody>
              {PLAN_FEATURES.map((f, i) => (
                <tr key={f.label} className={i % 2 === 0 ? "bg-stone-900/30" : ""}>
                  <td className="px-4 py-2.5 text-stone-300">{f.label}</td>
                  <td className="px-4 py-2.5 text-center">
                    {typeof f.free === "boolean"
                      ? f.free ? <CheckCircle2 className="inline h-4 w-4 text-emerald-400" /> : <XCircle className="inline h-4 w-4 text-stone-600" />
                      : <span className="text-stone-400">{f.free}</span>
                    }
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {typeof f.premium === "boolean"
                      ? f.premium ? <CheckCircle2 className="inline h-4 w-4 text-emerald-400" /> : <XCircle className="inline h-4 w-4 text-stone-600" />
                      : <span className="font-medium text-amber-300">{f.premium}</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slot usage */}
      {slots && slots.platforms.length > 0 && (
        <div>
          <h2 className="mb-4 text-lg font-semibold text-stone-200">Active Slots</h2>
          <div className="space-y-3">
            {slots.platforms.map((p) => {
              const pct = p.limit ? (p.used / p.limit) * 100 : 0
              return (
                <div key={p.platform} className="rounded-xl border border-stone-800 bg-stone-900 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-medium text-stone-200">{stripBrand(p.platform_name)}</span>
                    <span className="text-sm font-mono text-stone-400">{p.used} / {p.limit}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-stone-800">
                    <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  {p.slots.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {p.slots.map((s, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <span className="text-stone-400">{s.account}</span>
                          <span className="text-stone-500">
                            <Clock className="inline mr-1 h-3 w-3" />
                            Frees {new Date(s.frees_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Shell>
  )
}

function UsageMeter({ icon: Icon, label, value, max, suffix, color, full }: {
  icon: typeof Hash; label: string; value: number; max: number; suffix?: string; color: string; full?: boolean
}) {
  const colorMap: Record<string, { bg: string; border: string; text: string; bar: string }> = {
    amber: { bg: "from-amber-500/15 to-amber-600/5", border: "border-amber-500/20", text: "text-amber-400", bar: "bg-amber-500" },
    emerald: { bg: "from-emerald-500/15 to-emerald-600/5", border: "border-emerald-500/20", text: "text-emerald-400", bar: "bg-emerald-500" },
    sky: { bg: "from-sky-500/15 to-sky-600/5", border: "border-sky-500/20", text: "text-sky-400", bar: "bg-sky-500" },
    violet: { bg: "from-violet-500/15 to-violet-600/5", border: "border-violet-500/20", text: "text-violet-400", bar: "bg-violet-500" },
  }
  const c = colorMap[color]
  const pct = max > 0 ? (value / max) * 100 : 0

  return (
    <div className={`rounded-2xl border ${c.border} bg-gradient-to-br ${c.bg} p-4`}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`h-4 w-4 ${c.text}`} />
        <span className="text-xs font-medium text-stone-400">{label}</span>
      </div>
      <div className="text-lg font-bold text-stone-100">
        {full ? `${value}${suffix || ""}` : `${value} / ${max}`}
      </div>
      {!full && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-800/50">
          <div className={`h-full rounded-full ${c.bar} transition-all`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  )
}
