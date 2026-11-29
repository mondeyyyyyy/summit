"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth"
import { Mountain, User, UserPlus, Eye, EyeOff } from "lucide-react"

export default function LoginPage() {
  const { login, register, user, loading } = useAuth()
  const router = useRouter()
  const [tab, setTab] = useState<"login" | "register">("login")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [showPw, setShowPw] = useState(false)

  useEffect(() => {
    if (!loading && user) router.replace("/")
  }, [loading, user, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    try {
      if (tab === "login") {
        await login(username.trim(), password)
      } else {
        await register(username.trim(), password)
      }
      router.replace("/")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-stone-950 p-4 overflow-hidden">
      <div className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[600px] rounded-full bg-amber-500/[0.07] blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-[300px] w-[800px] rounded-full bg-orange-600/[0.04] blur-[100px]" />

      <div className="relative w-full max-w-sm space-y-8">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-600/20 ring-1 ring-amber-500/20">
            <Mountain className="h-7 w-7 text-amber-500" />
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 bg-clip-text text-transparent">
            Summit
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            {tab === "login" ? "Sign in to your account" : "Create a new account"}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex rounded-xl border border-stone-800 bg-stone-900 p-1">
          <button
            onClick={() => { setTab("login"); setError("") }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-all ${
              tab === "login" ? "bg-stone-800 text-white" : "text-stone-500 hover:text-stone-300"
            }`}
          >
            <User className="h-4 w-4" /> Sign in
          </button>
          <button
            onClick={() => { setTab("register"); setError("") }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-all ${
              tab === "register" ? "bg-stone-800 text-white" : "text-stone-500 hover:text-stone-300"
            }`}
          >
            <UserPlus className="h-4 w-4" /> Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="card glow-amber">
            <div className="space-y-3">
              <div>
                <label htmlFor="username" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username…"
                  className="input"
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password…"
                    className="input pr-10"
                  />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300 transition-colors">
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            {tab === "register" && password.length > 0 && password.length < 6 && (
              <p className="mt-3 text-xs text-amber-400">Password must be at least 6 characters</p>
            )}

            {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting || !username.trim() || !password || (tab === "register" && password.length < 6)}
              className="btn-primary mt-4 w-full py-3"
            >
              {submitting ? "Please wait…" : tab === "login" ? "Sign in" : "Create account"}
            </button>
          </div>
        </form>
        <p className="text-center text-[10px] text-stone-700 mt-6">Summit · Private beta</p>
      </div>
    </div>
  )
}
