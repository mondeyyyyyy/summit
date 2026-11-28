"use client"

import type { ReactNode } from "react"

interface Tab { id: string; label: string; icon?: ReactNode }

export function Tabs({ tabs, active, onChange }: { tabs: Tab[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="mb-6 flex gap-1 rounded-xl border border-stone-800 bg-stone-900/50 p-1 overflow-x-auto">
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
            active === t.id
              ? "bg-gradient-to-r from-amber-500/15 to-orange-500/10 text-amber-100 shadow-sm shadow-amber-500/5"
              : "text-stone-500 hover:text-stone-300"
          }`}
        >
          {t.icon}{t.label}
        </button>
      ))}
    </div>
  )
}
