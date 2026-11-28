"use client"

import { createContext, useContext, useState, useCallback, type ReactNode } from "react"
import { AlertTriangle } from "lucide-react"

interface ConfirmOpts {
  title: string
  message: string
  confirm?: string
  destructive?: boolean
}

interface ConfirmCtx {
  confirm: (opts: ConfirmOpts) => Promise<boolean>
}

const Ctx = createContext<ConfirmCtx>({ confirm: () => Promise.resolve(false) })
export const useConfirm = () => useContext(Ctx)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null)

  const confirm = useCallback((opts: ConfirmOpts) => {
    return new Promise<boolean>(resolve => setState({ ...opts, resolve }))
  }, [])

  const answer = (v: boolean) => {
    state?.resolve(v)
    setState(null)
  }

  return (
    <Ctx value={{ confirm }}>
      {children}
      {state && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => answer(false)}
          onKeyDown={(e) => { if (e.key === "Escape") answer(false) }} tabIndex={-1} ref={el => el?.focus()}>
          <div className="mx-4 w-full max-w-sm rounded-2xl border border-stone-800 bg-stone-900 p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-center gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${state.destructive ? "bg-red-500/15" : "bg-amber-500/15"}`}>
                <AlertTriangle className={`h-5 w-5 ${state.destructive ? "text-red-400" : "text-amber-400"}`} />
              </div>
              <h3 className="text-lg font-semibold text-stone-100">{state.title}</h3>
            </div>
            <p className="mb-6 text-sm text-stone-400">{state.message}</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => answer(false)} className="btn-secondary">Cancel</button>
              <button onClick={() => answer(true)}
                className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 ${
                  state.destructive ? "bg-red-600" : "btn-primary"
                }`}>
                {state.confirm ?? "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx>
  )
}
