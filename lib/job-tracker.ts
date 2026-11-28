import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs"
import { join } from "path"

const DATA_DIR = process.env.DATA_DIR || join(process.cwd(), "data")
const FILE = join(DATA_DIR, "job-usage.json")

interface DailyUsage { [date: string]: { [userId: string]: number } }

function load(): DailyUsage {
  try { return JSON.parse(readFileSync(FILE, "utf-8")) } catch { return {} }
}

function save(data: DailyUsage) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  const today = new Date().toISOString().slice(0, 10)
  const pruned: DailyUsage = {}
  for (const [date, usage] of Object.entries(data)) {
    if (date >= today) pruned[date] = usage
  }
  writeFileSync(FILE, JSON.stringify(pruned, null, 2))
}

function todayKey() { return new Date().toISOString().slice(0, 10) }

export function getJobsUsedToday(userId: string): number {
  const data = load()
  return data[todayKey()]?.[userId] ?? 0
}

export function incrementJobsToday(userId: string) {
  const data = load()
  const key = todayKey()
  if (!data[key]) data[key] = {}
  data[key][userId] = (data[key][userId] ?? 0) + 1
  save(data)
}
