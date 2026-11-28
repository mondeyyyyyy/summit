"use client"

import { useEffect, useState, useCallback } from "react"
import { useAuth } from "@/lib/auth"
import { Shell } from "@/components/shell"
import { Tabs } from "@/components/tabs"
import { api, stripBrand } from "@/lib/api"
import type { Settings, PlatformSettings, Platform } from "@/lib/types"
import { Save, Settings2, Sliders, BookOpen, Palette, RotateCcw, Lock, GraduationCap, Bell } from "lucide-react"
import { useToast } from "@/components/toast"
import { useTheme, THEMES, type ThemeId } from "@/components/theme"

const TIME_PRESETS = [
  { label: "10 min", value: 600 },
  { label: "20 min", value: 1200 },
  { label: "30 min", value: 1800 },
  { label: "45 min", value: 2700 },
  { label: "60 min", value: 3600 },
]

export default function SettingsPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState("general")
  const [general, setGeneral] = useState<Settings | null>(null)
  const [platforms, setPlatforms] = useState<Platform[]>([])
  const [selectedPlatform, setSelectedPlatform] = useState("")
  const [platSettings, setPlatSettings] = useState<PlatformSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()
  const { theme, setTheme } = useTheme()

  const refreshGeneral = useCallback(async () => {
    if (!user) return
    try {
      const [s, p] = await Promise.all([api.settings(), api.platforms()])
      setGeneral(s.settings)
      setPlatforms(p.platforms ?? [])
    } catch {}
  }, [user])

  useEffect(() => { refreshGeneral() }, [refreshGeneral])


  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const t = params.get("tab")
    if (t) setTab(t)
  }, [])

  const loadPlatform = async (slug: string) => {
    if (!slug) { setPlatSettings(null); return }
    setSelectedPlatform(slug)
    try { setPlatSettings(await api.platformSettings(slug)) } catch {}
  }

  useEffect(() => {
    if (tab === "sparx" && !platSettings) loadPlatform("maths")
    if (tab === "seneca" && (!platSettings || selectedPlatform !== "learning")) loadPlatform("learning")
    if (tab === "platforms") {
      const p = new URLSearchParams(window.location.search).get("p")
      if (p && !selectedPlatform) loadPlatform(p)
    }
  }, [tab])

  const saveGeneral = async () => {
    if (!general) return
    setSaving(true)
    try { await api.patchSettings(general as unknown as Record<string, unknown>); toast("Settings saved", "success") } catch { toast("Failed to save", "error") } finally { setSaving(false) }
  }

  const savePlatform = async () => {
    if (!platSettings) return
    setSaving(true)
    try { await api.patchPlatformSettings(selectedPlatform, platSettings.settings); toast("Platform settings saved", "success") } catch { toast("Failed to save", "error") } finally { setSaving(false) }
  }

  return (
    <Shell>
      <h1 className="mb-6 text-xl font-bold">Settings</h1>

      <Tabs
        tabs={[
          { id: "general", label: "General", icon: <Settings2 className="h-4 w-4" /> },
          { id: "account", label: "Account", icon: <Lock className="h-4 w-4" /> },
          { id: "theme", label: "Theme", icon: <Palette className="h-4 w-4" /> },
          { id: "sparx", label: "Sparx Maths", icon: <BookOpen className="h-4 w-4" /> },
          { id: "seneca", label: "Seneca", icon: <GraduationCap className="h-4 w-4" /> },
          { id: "platforms", label: "All Platforms", icon: <Sliders className="h-4 w-4" /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      {/* General */}
      {tab === "general" && !general && (
        <div className="max-w-lg space-y-4 animate-pulse">
          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-5">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex items-center justify-between">
                <div className="space-y-1.5">
                  <div className="h-4 w-28 rounded bg-stone-800" />
                  <div className="h-3 w-44 rounded bg-stone-800" />
                </div>
                <div className="h-6 w-11 rounded-full bg-stone-800" />
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === "general" && general && (
        <div className="max-w-lg space-y-4">
          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-4">
            <Toggle label="Username on embed" desc="Show your name on the task progress embed" checked={general.username_on_embed}
              onChange={(v) => setGeneral({ ...general, username_on_embed: v })} />
            <Toggle label="Completion ping" desc="Get a notification when a task finishes" checked={general.completion_ping}
              onChange={(v) => setGeneral({ ...general, completion_ping: v })} />
            <Toggle label="Creator mode" desc="Unlock creator tools and features" checked={general.creator_mode}
              onChange={(v) => setGeneral({ ...general, creator_mode: v })} />
            <div className="border-t border-stone-800 pt-4">
              <Field label="When you start a task" desc="Choose whether tasks begin immediately or ask for confirmation first">
                <select value={general.task_start} onChange={(e) => setGeneral({ ...general, task_start: e.target.value })} className="input">
                  <option value="instant">Start immediately</option>
                  <option value="confirm">Ask me first</option>
                </select>
              </Field>
            </div>
            <Field label="Account sort order" desc="How your accounts are ordered in dropdowns and lists">
              <select value={general.sort} onChange={(e) => setGeneral({ ...general, sort: e.target.value })} className="input">
                <option value="most_used">Most used first</option>
                <option value="alphabetical">A to Z</option>
                <option value="recently_added">Newest first</option>
              </select>
            </Field>
          </div>
          <SaveBtn onClick={saveGeneral} saving={saving} />

          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-semibold text-stone-200">Browser Notifications</h3>
            </div>
            <p className="text-xs text-stone-500">Get notified when tasks complete, even when you&apos;re on another tab</p>
            <NotificationToggle />
          </div>

          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-2">
            <h3 className="text-sm font-semibold text-stone-200">Setup Wizard</h3>
            <p className="text-xs text-stone-500">Re-run the first-time setup wizard on your next page load</p>
            <button onClick={() => {
              if (user) {
                try { localStorage.removeItem(`summit-setup-${user.id}`) } catch {}
                toast("Wizard will show on next page load", "success")
              }
            }} className="flex items-center gap-1.5 rounded-lg bg-stone-800 px-3 py-2 text-xs text-stone-400 hover:text-stone-200 transition-colors">
              <RotateCcw className="h-3 w-3" />
              Reset wizard
            </button>
          </div>
        </div>
      )}

      {/* Account */}
      {tab === "account" && <PasswordChange />}

      {/* Theme */}
      {tab === "theme" && (
        <div className="max-w-lg space-y-4">
          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-4">
            <div>
              <h3 className="mb-1 text-sm font-semibold text-stone-200">Accent Color</h3>
              <p className="text-xs text-stone-500">Choose your dashboard theme</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {THEMES.map(t => (
                <button key={t.id} onClick={() => setTheme(t.id as ThemeId)}
                  className={`rounded-xl p-3 text-left transition-all ${
                    theme === t.id
                      ? "bg-stone-800 ring-2"
                      : "bg-stone-800/50 hover:bg-stone-800"
                  }`}
                  style={theme === t.id ? { ringColor: t.accent, boxShadow: `0 0 0 2px ${t.accent}80` } : undefined}
                >
                  {/* Mini preview */}
                  <div className="mb-3 flex h-16 overflow-hidden rounded-lg border border-stone-700/50 bg-stone-950">
                    <div className="w-10 border-r border-stone-800 p-1.5 flex flex-col gap-1">
                      <div className="h-1.5 w-full rounded-sm" style={{ backgroundColor: t.accent }} />
                      <div className="h-1 w-full rounded-sm bg-stone-700" />
                      <div className="h-1 w-full rounded-sm bg-stone-700" />
                      <div className="h-1 w-full rounded-sm bg-stone-700" />
                    </div>
                    <div className="flex-1 p-2 space-y-1.5">
                      <div className="flex gap-1.5">
                        <div className="h-4 w-10 rounded" style={{ backgroundColor: `${t.accent}25`, borderColor: `${t.accent}30`, borderWidth: 1 }} />
                        <div className="h-4 w-10 rounded" style={{ backgroundColor: `${t.accent}25`, borderColor: `${t.accent}30`, borderWidth: 1 }} />
                      </div>
                      <div className="h-2 w-16 rounded-full bg-stone-800">
                        <div className="h-full w-3/5 rounded-full" style={{ backgroundColor: t.accent }} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-5 rounded-md" style={{ background: `linear-gradient(135deg, ${t.accent}, ${t.accent}bb)` }} />
                    <span className="text-sm font-medium text-stone-200">{t.label}</span>
                    {theme === t.id && (
                      <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider" style={{ color: t.accent }}>Active</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sparx Maths */}
      {tab === "sparx" && platSettings && selectedPlatform === "maths" && (
        <div className="max-w-lg space-y-4">
          {/* Score range */}
          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-4">
            <div>
              <h3 className="mb-1 text-sm font-semibold text-stone-200">Target Score</h3>
              <p className="text-xs text-stone-500">How accurate the answers will be — a random score between min and max is picked each time to look realistic</p>
            </div>
            {/* Visual range bar */}
            <div className="rounded-lg bg-stone-800 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-2xl font-bold font-mono text-amber-400">{platSettings.settings.min}%</span>
                <span className="text-xs text-stone-500">to</span>
                <span className="text-2xl font-bold font-mono text-amber-400">{platSettings.settings.max}%</span>
              </div>
              <div className="relative h-3 rounded-full bg-stone-700">
                <div
                  className="absolute h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all"
                  style={{
                    left: `${platSettings.settings.min}%`,
                    width: `${platSettings.settings.max - platSettings.settings.min}%`,
                  }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-400">Min score</label>
                <input type="range" min={0} max={100} value={platSettings.settings.min}
                  onChange={(e) => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, min: Math.min(+e.target.value, platSettings.settings.max) } })}
                  className="w-full" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-400">Max score</label>
                <input type="range" min={0} max={100} value={platSettings.settings.max}
                  onChange={(e) => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, max: Math.max(+e.target.value, platSettings.settings.min) } })}
                  className="w-full" />
              </div>
            </div>
          </div>

          {/* Timing */}
          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-4">
            <div>
              <h3 className="mb-1 text-sm font-semibold text-stone-200">Timing</h3>
              <p className="text-xs text-stone-500">Controls how long it takes to complete — affects how natural it looks</p>
            </div>
            <Field label="Speed" desc="Realistic adds natural delays between questions, Fast rushes through, Fixed uses an exact time you set">
              <div className="flex gap-2">
                {["realistic", "fast", "fixed"].map(m => (
                  <button key={m} onClick={() => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, time_mode: m } })}
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                      platSettings.settings.time_mode === m
                        ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                        : "bg-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    {m === "realistic" ? "Realistic" : m === "fast" ? "Fast" : "Fixed"}
                  </button>
                ))}
              </div>
            </Field>
            {platSettings.settings.time_mode === "fixed" && (
              <div>
                <label className="mb-2 block text-xs font-medium text-stone-400">How long it should take</label>
                <div className="flex flex-wrap gap-2">
                  {TIME_PRESETS.map(p => (
                    <button key={p.value} onClick={() => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, total_time: p.value } })}
                      className={`rounded-lg px-3 py-1.5 text-sm transition-all ${
                        platSettings.settings.total_time === p.value
                          ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                          : "bg-stone-800 text-stone-400 hover:text-stone-200"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <input type="range" min={60} max={7200} step={60} value={platSettings.settings.total_time}
                  onChange={(e) => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, total_time: +e.target.value } })}
                  className="mt-3 w-full"
                />
                <div className="mt-1 text-xs text-stone-500 text-center">{Math.floor(platSettings.settings.total_time / 60)} min {platSettings.settings.total_time % 60}s</div>
              </div>
            )}
            <Field label="Completion target" desc="How much of the task to complete — 100% finishes everything, lower values stop early">
              <div className="flex items-center gap-3">
                <input type="range" min={0} max={100} value={platSettings.settings.percentage ?? 100}
                  onChange={(e) => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, percentage: +e.target.value } })}
                  className="flex-1"
                />
                <span className="w-12 text-right text-sm font-mono text-stone-300">{platSettings.settings.percentage ?? 100}%</span>
              </div>
            </Field>
          </div>

          {platSettings.own.length > 0 && (
            <div className="text-xs text-stone-600">
              Custom settings: {platSettings.own.join(", ")} — everything else uses your defaults
            </div>
          )}
          <SaveBtn onClick={savePlatform} saving={saving} />
        </div>
      )}

      {/* Seneca Learning */}
      {tab === "seneca" && !platSettings && (
        <div className="max-w-lg animate-pulse">
          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-5">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-10 rounded bg-stone-800" />
            ))}
          </div>
        </div>
      )}
      {tab === "seneca" && platSettings && selectedPlatform === "learning" && (
        <div className="max-w-lg space-y-4">
          {/* Score range */}
          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-4">
            <div>
              <h3 className="mb-1 text-sm font-semibold text-stone-200">Target Score</h3>
              <p className="text-xs text-stone-500">How accurate the answers will be — a random score between min and max is picked each time</p>
            </div>
            <div className="rounded-lg bg-stone-800 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-2xl font-bold font-mono text-violet-400">{platSettings.settings.min}%</span>
                <span className="text-xs text-stone-500">to</span>
                <span className="text-2xl font-bold font-mono text-violet-400">{platSettings.settings.max}%</span>
              </div>
              <div className="relative h-3 rounded-full bg-stone-700">
                <div
                  className="absolute h-full rounded-full bg-gradient-to-r from-violet-500 to-purple-500 transition-all"
                  style={{
                    left: `${platSettings.settings.min}%`,
                    width: `${platSettings.settings.max - platSettings.settings.min}%`,
                  }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-400">Min score</label>
                <input type="range" min={0} max={100} value={platSettings.settings.min}
                  onChange={(e) => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, min: Math.min(+e.target.value, platSettings.settings.max) } })}
                  className="w-full" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-400">Max score</label>
                <input type="range" min={0} max={100} value={platSettings.settings.max}
                  onChange={(e) => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, max: Math.max(+e.target.value, platSettings.settings.min) } })}
                  className="w-full" />
              </div>
            </div>
          </div>

          {/* Timing */}
          <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-4">
            <div>
              <h3 className="mb-1 text-sm font-semibold text-stone-200">Timing</h3>
              <p className="text-xs text-stone-500">Controls how long it takes to complete — affects how natural it looks</p>
            </div>
            <Field label="Speed" desc="Realistic adds natural delays, Fast rushes through, Fixed uses an exact time you set">
              <div className="flex gap-2">
                {["realistic", "fast", "fixed"].map(m => (
                  <button key={m} onClick={() => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, time_mode: m } })}
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                      platSettings.settings.time_mode === m
                        ? "bg-violet-500/20 text-violet-300 ring-1 ring-violet-500/30"
                        : "bg-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    {m === "realistic" ? "Realistic" : m === "fast" ? "Fast" : "Fixed"}
                  </button>
                ))}
              </div>
            </Field>
            {platSettings.settings.time_mode === "fixed" && (
              <div>
                <label className="mb-2 block text-xs font-medium text-stone-400">How long it should take</label>
                <div className="flex flex-wrap gap-2">
                  {TIME_PRESETS.map(p => (
                    <button key={p.value} onClick={() => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, total_time: p.value } })}
                      className={`rounded-lg px-3 py-1.5 text-sm transition-all ${
                        platSettings.settings.total_time === p.value
                          ? "bg-violet-500/20 text-violet-300 ring-1 ring-violet-500/30"
                          : "bg-stone-800 text-stone-400 hover:text-stone-200"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <input type="range" min={60} max={7200} step={60} value={platSettings.settings.total_time}
                  onChange={(e) => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, total_time: +e.target.value } })}
                  className="mt-3 w-full"
                />
                <div className="mt-1 text-xs text-stone-500 text-center">{Math.floor(platSettings.settings.total_time / 60)} min {platSettings.settings.total_time % 60}s</div>
              </div>
            )}
            <Field label="Completion target" desc="How much of the task to complete — 100% finishes everything, lower values stop early">
              <div className="flex items-center gap-3">
                <input type="range" min={0} max={100} value={platSettings.settings.percentage ?? 100}
                  onChange={(e) => setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, percentage: +e.target.value } })}
                  className="flex-1"
                />
                <span className="w-12 text-right text-sm font-mono text-stone-300">{platSettings.settings.percentage ?? 100}%</span>
              </div>
            </Field>
          </div>

          {platSettings.own.length > 0 && (
            <div className="text-xs text-stone-600">
              Custom settings: {platSettings.own.join(", ")} — everything else uses your defaults
            </div>
          )}
          <SaveBtn onClick={savePlatform} saving={saving} />
        </div>
      )}

      {/* All Platforms */}
      {tab === "platforms" && (
        <div className="max-w-lg space-y-4">
          <select value={selectedPlatform} onChange={(e) => loadPlatform(e.target.value)} className="input">
            <option value="">Select platform…</option>
            {platforms.map((p) => (
              <option key={p.platform} value={p.platform}>{stripBrand(p.platform_name)}</option>
            ))}
          </select>

          {platSettings && selectedPlatform !== "maths" && selectedPlatform !== "learning" && (
            <>
              <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-4">
                <div>
                  <h3 className="mb-1 text-sm font-semibold text-stone-200">Target Score</h3>
                  <p className="text-xs text-stone-500">The accuracy range — a random score in this range is used each time</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Min score" desc="Lowest possible accuracy">
                    <input type="number" min={0} max={100} value={platSettings.settings.min} onChange={(e) =>
                      setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, min: +e.target.value } })
                    } className="input" />
                  </Field>
                  <Field label="Max score" desc="Highest possible accuracy">
                    <input type="number" min={0} max={100} value={platSettings.settings.max} onChange={(e) =>
                      setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, max: +e.target.value } })
                    } className="input" />
                  </Field>
                </div>
                <Field label="Speed" desc="Realistic = natural delays, Fast = quick, Fixed = exact time you choose">
                  <select value={platSettings.settings.time_mode} onChange={(e) =>
                    setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, time_mode: e.target.value } })
                  } className="input">
                    <option value="realistic">Realistic</option>
                    <option value="fast">Fast</option>
                    <option value="fixed">Fixed time</option>
                  </select>
                </Field>
                {platSettings.settings.time_mode === "fixed" && (
                  <Field label="Total time" desc="How long it should take in minutes">
                    <div className="flex items-center gap-2">
                      <input type="number" value={Math.round(platSettings.settings.total_time / 60)} onChange={(e) =>
                        setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, total_time: +e.target.value * 60 } })
                      } className="input w-24" min={1} max={120} />
                      <span className="text-sm text-stone-500">minutes</span>
                    </div>
                  </Field>
                )}
                <Field label="Completion target" desc="How much to complete — leave blank to finish everything">
                  <div className="flex items-center gap-2">
                    <input type="number" value={platSettings.settings.percentage ?? ""} onChange={(e) =>
                      setPlatSettings({ ...platSettings, settings: { ...platSettings.settings, percentage: e.target.value ? +e.target.value : null } })
                    } className="input w-24" placeholder="100" min={0} max={100} />
                    <span className="text-sm text-stone-500">%</span>
                  </div>
                </Field>
                {platSettings.own.length > 0 && (
                  <div className="text-xs text-stone-500">Custom settings: {platSettings.own.join(", ")}</div>
                )}
              </div>
              <SaveBtn onClick={savePlatform} saving={saving} />
            </>
          )}

          {platSettings && (selectedPlatform === "maths" || selectedPlatform === "learning") && (
            <p className="text-sm text-stone-500">Use the {selectedPlatform === "maths" ? "Sparx Maths" : "Seneca"} tab for enhanced settings</p>
          )}
        </div>
      )}
    </Shell>
  )
}

function SaveBtn({ onClick, saving }: { onClick: () => void; saving: boolean }) {
  return (
    <button onClick={onClick} disabled={saving} className="btn-primary flex items-center gap-1.5">
      <Save className="h-4 w-4" />
      {saving ? "Saving…" : "Save changes"}
    </button>
  )
}

function Toggle({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <div className="text-sm text-stone-200">{label}</div>
        {desc && <div className="text-xs text-stone-500">{desc}</div>}
      </div>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-amber-600" : "bg-stone-700"}`}>
        <span className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-white transition-transform ${checked ? "translate-x-5" : ""}`} />
      </button>
    </div>
  )
}

function PasswordChange() {
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const submit = async () => {
    if (next !== confirm) { toast("Passwords don't match", "error"); return }
    if (next.length < 6) { toast("Password must be at least 6 characters", "error"); return }
    setSaving(true)
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      })
      if (res.ok) { toast("Password changed", "success"); setCurrent(""); setNext(""); setConfirm("") }
      else { const d = await res.json(); toast(d.error || "Failed", "error") }
    } catch { toast("Failed to change password", "error") }
    finally { setSaving(false) }
  }

  return (
    <div className="max-w-lg space-y-4">
      <div className="rounded-xl border border-stone-800 bg-stone-900 p-5 space-y-4">
        <div>
          <h3 className="mb-1 text-sm font-semibold text-stone-200">Change Password</h3>
          <p className="text-xs text-stone-500">Update your login password</p>
        </div>
        <Field label="Current password">
          <input type="password" value={current} onChange={e => setCurrent(e.target.value)} className="input" />
        </Field>
        <Field label="New password">
          <input type="password" value={next} onChange={e => setNext(e.target.value)} className="input" />
        </Field>
        <Field label="Confirm new password">
          <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} className="input" />
        </Field>
      </div>
      <SaveBtn onClick={submit} saving={saving} />
    </div>
  )
}

function NotificationToggle() {
  const [perm, setPerm] = useState<NotificationPermission>("default")
  useEffect(() => {
    if (typeof Notification !== "undefined") setPerm(Notification.permission)
  }, [])

  const request = async () => {
    if (typeof Notification === "undefined") return
    const result = await Notification.requestPermission()
    setPerm(result)
    if (result === "granted") new Notification("Summit", { body: "Notifications enabled!" })
  }

  if (typeof window !== "undefined" && typeof Notification === "undefined") {
    return <p className="text-xs text-stone-500">Your browser doesn&apos;t support notifications</p>
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="text-sm text-stone-300">
        {perm === "granted" ? "Enabled" : perm === "denied" ? "Blocked by browser" : "Not enabled"}
      </div>
      {perm === "default" && (
        <button onClick={request} className="btn-primary text-xs px-4 py-2">Enable</button>
      )}
      {perm === "granted" && (
        <span className="text-xs text-emerald-400">Active</span>
      )}
      {perm === "denied" && (
        <span className="text-xs text-red-400">Reset in browser settings</span>
      )}
    </div>
  )
}

function Field({ label, desc, children }: { label: string; desc?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-0.5 block text-sm font-medium text-stone-300">{label}</label>
      {desc && <p className="mb-2 text-xs text-stone-500">{desc}</p>}
      {children}
    </div>
  )
}
