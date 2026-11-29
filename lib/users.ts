import { randomBytes, scryptSync, timingSafeEqual } from "crypto"
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs"
import { join } from "path"

interface User {
  id: string
  username: string
  hash: string
  role: "admin" | "user"
  platforms: string[]
  accountIds: string[]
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

const DATA_DIR = process.env.DATA_DIR || join(process.cwd(), "data")
const USERS_FILE = join(DATA_DIR, "users.json")
const REQUESTS_FILE = join(DATA_DIR, "slot-requests.json")

function load(): User[] {
  try {
    const raw = JSON.parse(readFileSync(USERS_FILE, "utf-8"))
    return raw.map((u: User) => ({
      ...u,
      accountIds: u.accountIds ?? [],
      accountSlots: u.accountSlots ?? 1,
      scheduleSlots: u.scheduleSlots ?? 2,
      jobSlots: u.jobSlots ?? 10,
    }))
  } catch { return [] }
}

function loadRequests(): SlotRequest[] {
  try { return JSON.parse(readFileSync(REQUESTS_FILE, "utf-8")) }
  catch { return [] }
}

function saveRequests(reqs: SlotRequest[]) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(REQUESTS_FILE, JSON.stringify(reqs, null, 2))
}

function save(users: User[]) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(USERS_FILE, JSON.stringify(users, null, 2))
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex")
  const key = scryptSync(password, salt, 64).toString("hex")
  return `${salt}:${key}`
}

function verifyPassword(password: string, hash: string): boolean {
  const [salt, key] = hash.split(":")
  const derived = scryptSync(password, salt, 64)
  return timingSafeEqual(derived, Buffer.from(key, "hex"))
}

export function createUser(username: string, password: string) {
  const users = load()
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase()))
    return { ok: false as const, error: "Username taken" }
  if (username.length < 3) return { ok: false as const, error: "Username must be at least 3 characters" }
  if (password.length < 6) return { ok: false as const, error: "Password must be at least 6 characters" }
  const user: User = {
    id: randomBytes(12).toString("hex"),
    username,
    hash: hashPassword(password),
    role: users.length === 0 ? "admin" : "user",
    platforms: [],
    accountIds: [],
    scheduleIds: [],
    createdAt: new Date().toISOString(),
    accountSlots: 2,
    scheduleSlots: 2,
    jobSlots: 10,
  }
  users.push(user)
  save(users)
  return { ok: true as const, id: user.id, role: user.role }
}

export function authenticate(username: string, password: string) {
  const users = load()
  const user = users.find(u => u.username.toLowerCase() === username.toLowerCase())
  if (!user || !verifyPassword(password, user.hash))
    return { ok: false as const, error: "Invalid username or password" }
  return { ok: true as const, id: user.id, username: user.username, role: user.role }
}

export function getUser(id: string) {
  const users = load()
  const u = users.find(u => u.id === id)
  return u ? { id: u.id, username: u.username, role: u.role, platforms: u.platforms, accountIds: u.accountIds, scheduleIds: u.scheduleIds, accountSlots: u.accountSlots, scheduleSlots: u.scheduleSlots, jobSlots: u.jobSlots } : null
}

export function listUsers() {
  return load().map(u => ({
    id: u.id, username: u.username, role: u.role,
    platforms: u.platforms, scheduleIds: u.scheduleIds, createdAt: u.createdAt,
    accountSlots: u.accountSlots, scheduleSlots: u.scheduleSlots, jobSlots: u.jobSlots,
  }))
}

export function deleteUser(id: string) {
  const users = load()
  const idx = users.findIndex(u => u.id === id)
  if (idx === -1) return false
  users.splice(idx, 1)
  save(users)
  return true
}

export function changePassword(id: string, currentPassword: string, newPassword: string) {
  if (newPassword.length < 6) return { ok: false as const, error: "New password must be at least 6 characters" }
  const users = load()
  const u = users.find(u => u.id === id)
  if (!u) return { ok: false as const, error: "User not found" }
  if (!verifyPassword(currentPassword, u.hash)) return { ok: false as const, error: "Current password is incorrect" }
  u.hash = hashPassword(newPassword)
  save(users)
  return { ok: true as const }
}

export function resetPassword(id: string, newPassword: string) {
  if (newPassword.length < 6) return false
  const users = load()
  const u = users.find(u => u.id === id)
  if (!u) return false
  u.hash = hashPassword(newPassword)
  save(users)
  return true
}

export function updateRole(id: string, role: "admin" | "user") {
  const users = load()
  const u = users.find(u => u.id === id)
  if (!u) return false
  u.role = role
  save(users)
  return true
}

export function addPlatform(userId: string, platform: string) {
  const users = load()
  const u = users.find(u => u.id === userId)
  if (!u || u.platforms.includes(platform)) return
  u.platforms.push(platform)
  save(users)
}

export function addAccountId(userId: string, accountId: string) {
  const users = load()
  const u = users.find(u => u.id === userId)
  if (!u || u.accountIds.includes(accountId)) return
  u.accountIds.push(accountId)
  save(users)
}

export function syncAccountIds(userId: string, ids: string[]) {
  const users = load()
  const u = users.find(u => u.id === userId)
  if (!u) return
  const next = [...new Set(ids)]
  if (next.length === u.accountIds.length && next.every(id => u.accountIds.includes(id))) return
  u.accountIds = next
  save(users)
}

export function removeAccountId(userId: string, accountId: string) {
  const users = load()
  const u = users.find(u => u.id === userId)
  if (!u) return
  u.accountIds = u.accountIds.filter(a => a !== accountId)
  save(users)
}

export function removePlatform(userId: string, platform: string) {
  const users = load()
  const u = users.find(u => u.id === userId)
  if (!u) return
  u.platforms = u.platforms.filter(p => p !== platform)
  save(users)
}

export function addSchedule(userId: string, scheduleId: string) {
  const users = load()
  const u = users.find(u => u.id === userId)
  if (!u) return
  u.scheduleIds.push(scheduleId)
  save(users)
}

export function syncScheduleIds(userId: string, ids: string[]) {
  const users = load()
  const u = users.find(u => u.id === userId)
  if (!u) return
  const next = [...new Set(ids)]
  if (next.length === u.scheduleIds.length && next.every(id => u.scheduleIds.includes(id))) return
  u.scheduleIds = next
  save(users)
}

export function removeSchedule(userId: string, scheduleId: string) {
  const users = load()
  const u = users.find(u => u.id === userId)
  if (!u) return
  u.scheduleIds = u.scheduleIds.filter(s => s !== scheduleId)
  save(users)
}

export function updateSlots(userId: string, accountSlots: number, scheduleSlots: number, jobSlots?: number) {
  const users = load()
  const u = users.find(u => u.id === userId)
  if (!u) return false
  u.accountSlots = Math.max(1, accountSlots)
  u.scheduleSlots = Math.max(0, scheduleSlots)
  if (jobSlots != null) u.jobSlots = Math.max(0, jobSlots)
  save(users)
  return true
}

export function requestSlots(userId: string, username: string, type: "account" | "schedule" | "job") {
  const reqs = loadRequests()
  if (reqs.some(r => r.userId === userId && r.type === type)) return false
  reqs.push({ userId, username, type, requestedAt: new Date().toISOString() })
  saveRequests(reqs)
  return true
}

const SPARX = new Set(["maths", "reader", "science"])

export function countAccountSlots(platforms: string[]): number {
  let count = 0
  let hasSparx = false
  for (const p of platforms) {
    if (SPARX.has(p)) hasSparx = true
    else count++
  }
  return count + (hasSparx ? 1 : 0)
}

export function getSlotRequests() { return loadRequests() }

export function clearSlotRequest(userId: string, type: "account" | "schedule" | "job") {
  const reqs = loadRequests().filter(r => !(r.userId === userId && r.type === type))
  saveRequests(reqs)
}
