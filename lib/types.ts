export interface User {
  username: string
  rank: string
  plus: boolean

  limits: { requests_per_minute: number; jobs_per_day: number; keys: number }
  jobs_today: number
}

export interface Account {
  id: string
  platform: string
  platform_name: string
  name: string
  alias: string | null
  favourite: boolean
}

export interface Group {
  id: string
  name: string
  accounts: Account[]
}

export interface Login {
  id: string
  status: string
  percent: number
  step: string | null
  platform: string
  platform_name: string
  account: { id: string | null; name: string }
  tasks: Task[]
  error: string | null
  bookmarklet: { script: string; site: string; keep_tab_open: boolean; expires_at: string } | null
  expires_at: string
}

export interface Task {
  id: string
  name: string
  due: string | null
  done: boolean
  percent: number | null
}

export interface IndependentLearning {
  amount: number
  level: number
  curriculum: string
}

export interface Job {
  id: string
  platform: string
  platform_name: string
  account: string
  task: string
  status: string
  position: number | null
  queue_length: number | null
  paused_until: string | null
  can_retry: boolean
  progress: JobProgress
  created_at: string
  finished_at: string | null
}

export interface JobProgress {
  text: string
  percent: number
  completed: number
  total: number
  parts: { name: string; percent: number; current: string }[]
  stats: { label: string; value: string }[]
  time_spent: number
  due: string
  answers_url: string | null
  error: string | null
}

export interface Schedule {
  id: string
  account_id: string
  account: string
  platform: string
  platform_name: string
  day: string
  hour: number
  minute: number
  task: string | null
  independent_learning: IndependentLearning | null
  enabled: boolean
  runs_left: number | null
}

export interface Settings {
  username_on_embed: boolean
  task_start: string
  theme: string
  sort: string
  creator_mode: boolean
  completion_ping: boolean
}

export interface PlatformSettings {
  platform: string
  platform_name: string
  settings: { min: number; max: number; time_mode: string; total_time: number; percentage: number | null }
  own: string[]
}

export interface Platform {
  platform: string
  platform_name: string
  status: string
}

export interface Slot {
  platform: string
  platform_name: string
  used: number
  limit: number
  slots: { account: string; frees_at: string }[]
}

export interface HistoryEntry {
  platform: string
  platform_name: string
  task: string
  via: string
  at: string
}
