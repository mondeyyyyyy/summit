"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"

export const THEMES = [
  { id: "summit", label: "Summit", accent: "#f59e0b" },
  { id: "ocean", label: "Ocean", accent: "#0ea5e9" },
  { id: "amethyst", label: "Amethyst", accent: "#8b5cf6" },
  { id: "forest", label: "Forest", accent: "#10b981" },
  { id: "rose", label: "Rose", accent: "#f43f5e" },
] as const

export type ThemeId = (typeof THEMES)[number]["id"]
export type Mode = "dark" | "light"

interface ThemeCtx {
  theme: ThemeId
  setTheme: (t: ThemeId) => void
  mode: Mode
  setMode: (m: Mode) => void
}

const Ctx = createContext<ThemeCtx>({ theme: "summit", setTheme: () => {}, mode: "dark", setMode: () => {} })

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>("summit")
  const [mode, setModeState] = useState<Mode>("dark")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem("summit-theme") as ThemeId | null
      if (saved && THEMES.some(t => t.id === saved)) setThemeState(saved)
      const savedMode = localStorage.getItem("summit-mode") as Mode | null
      if (savedMode === "light" || savedMode === "dark") setModeState(savedMode)
    } catch {}
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    document.documentElement.setAttribute("data-theme", theme)
    document.documentElement.setAttribute("data-mode", mode)
    try {
      localStorage.setItem("summit-theme", theme)
      localStorage.setItem("summit-mode", mode)
    } catch {}
  }, [theme, mode, mounted])

  const setTheme = (t: ThemeId) => setThemeState(t)
  const setMode = (m: Mode) => setModeState(m)

  return <Ctx value={{ theme, setTheme, mode, setMode }}>{children}</Ctx>
}

export const useTheme = () => useContext(Ctx)
