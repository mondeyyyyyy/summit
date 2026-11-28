import { type NextRequest } from "next/server"
import { getSession } from "@/lib/session"
import { getUser, addPlatform, addSchedule, removeSchedule, addAccountId, removeAccountId, syncScheduleIds, syncAccountIds, countAccountSlots } from "@/lib/users"
import { getJobsUsedToday, incrementJobsToday } from "@/lib/job-tracker"

const BASE = "https://senai.uk/api/v1"

async function handle(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const user = getUser(session.id)
  if (!user) return Response.json({ error: "User not found" }, { status: 401 })

  const key = process.env.SENAI_API_KEY
  if (!key) return Response.json({ error: "API key not configured" }, { status: 500 })

  const { path } = await params
  const apiPath = "/" + path.join("/")
  const url = new URL(req.url)
  const mineOnly = url.searchParams.get("mine") === "true"
  url.searchParams.delete("mine")
  const targetUrl = `${BASE}${apiPath}${url.search}`

  let body: string | undefined
  if (req.method !== "GET" && req.method !== "HEAD") {
    body = await req.text()
  }

  // Enforce per-user limits on creation
  if (req.method === "POST" && body) {
    try {
      const parsed = JSON.parse(body)
      if (apiPath === "/logins" && parsed.save && parsed.platform) {
        if (countAccountSlots(user.platforms) >= user.accountSlots)
          return Response.json({ error: `Account limit reached (${user.accountSlots} slot${user.accountSlots !== 1 ? "s" : ""})` }, { status: 403 })
      }
      if (apiPath === "/schedules") {
        if (user.scheduleIds.length >= user.scheduleSlots)
          return Response.json({ error: `Schedule limit reached (${user.scheduleSlots} slot${user.scheduleSlots !== 1 ? "s" : ""})` }, { status: 403 })
      }
      if (apiPath.match(/^\/logins\/[^/]+\/start$/)) {
        const used = getJobsUsedToday(session.id)
        if (used >= user.jobSlots)
          return Response.json({ error: `Daily task limit reached (${user.jobSlots}/day). Try again tomorrow or request more slots.` }, { status: 403 })
      }
    } catch {}
  }

  let proxyRes: Response
  try {
    proxyRes = await fetch(targetUrl, {
      method: req.method,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(15000),
    })
  } catch (e) {
    const msg = e instanceof DOMException && e.name === "TimeoutError" ? "Upstream timeout" : "Upstream unreachable"
    return Response.json({ error: msg }, { status: 502 })
  }

  const contentType = proxyRes.headers.get("content-type") || ""
  if (!contentType.includes("json")) {
    return new Response(await proxyRes.text(), { status: proxyRes.status })
  }

  const data = await proxyRes.json()

  // Track ownership after successful creation
  if (proxyRes.ok && req.method === "POST" && body) {
    try {
      const parsed = JSON.parse(body)
      if (apiPath === "/logins" && parsed.save && parsed.platform) {
        addPlatform(session.id, parsed.platform)
        if (data.account?.id) addAccountId(session.id, data.account.id)
      }
      if (apiPath === "/schedules" && data.id) {
        addSchedule(session.id, data.id)
      }
      if (apiPath.match(/^\/logins\/[^/]+\/start$/)) {
        incrementJobsToday(session.id)
      }
    } catch {}
  }

  if (proxyRes.ok && req.method === "DELETE") {
    const accDel = apiPath.match(/^\/accounts\/(.+)$/)
    if (accDel) removeAccountId(session.id, accDel[1])
    const schedDel = apiPath.match(/^\/schedules\/(.+)$/)
    if (schedDel) removeSchedule(session.id, schedDel[1])
  }

  // Per-user data isolation: non-admins only see their own data, admins can opt in with ?mine=true
  if (proxyRes.ok && req.method === "GET" && (user.role !== "admin" || mineOnly)) {
    if (apiPath === "/accounts") {
      const arr = Array.isArray(data) ? data : (data as { accounts?: unknown }).accounts
      if (Array.isArray(arr)) {
        const filtered = user.accountIds.length > 0
          ? arr.filter((a: { id: string; platform: string }) => user.accountIds.includes(a.id))
          : arr.filter((a: { id: string; platform: string }) => user.platforms.includes(a.platform))
        return Response.json(Array.isArray(data) ? filtered : { ...(data as object), accounts: filtered }, { status: proxyRes.status })
      }
    }
    if (apiPath === "/schedules") {
      const arr = Array.isArray(data) ? data : (data as { schedules?: unknown }).schedules
      if (Array.isArray(arr)) {
        const filtered = arr.filter((s: { id: string }) => user.scheduleIds.includes(s.id))
        return Response.json(Array.isArray(data) ? filtered : { ...(data as object), schedules: filtered }, { status: proxyRes.status })
      }
    }
    if (apiPath === "/jobs") {
      const arr = Array.isArray(data) ? data : (data as { jobs?: unknown }).jobs
      if (Array.isArray(arr)) {
        const filtered = arr.filter((j: { platform: string }) => user.platforms.includes(j.platform))
        return Response.json(Array.isArray(data) ? filtered : { ...(data as object), jobs: filtered }, { status: proxyRes.status })
      }
    }
    if (apiPath.startsWith("/history") && data && typeof data === "object" && "jobs" in data) {
      const d = data as { jobs: { platform: string }[]; [k: string]: unknown }
      d.jobs = d.jobs.filter(e => user.platforms.includes(e.platform))
      return Response.json(d, { status: proxyRes.status })
    }
    if (apiPath === "/slots" && data && typeof data === "object" && "platforms" in data) {
      const d = data as { platforms: { platform: string }[]; [k: string]: unknown }
      d.platforms = d.platforms.filter(p => user.platforms.includes(p.platform))
      return Response.json(d, { status: proxyRes.status })
    }
  }

  // Sync IDs with SenAI so imported items are counted
  if (proxyRes.ok && req.method === "GET") {
    if (apiPath === "/schedules") {
      const arr = Array.isArray(data) ? data : (data as { schedules?: unknown }).schedules
      if (Array.isArray(arr)) syncScheduleIds(session.id, arr.map((s: { id: string }) => s.id))
    }
    if (apiPath === "/accounts") {
      const arr = Array.isArray(data) ? data : (data as { accounts?: unknown }).accounts
      if (Array.isArray(arr)) syncAccountIds(session.id, arr.map((a: { id: string }) => a.id))
    }
  }

  return Response.json(data, { status: proxyRes.status })
}

export const GET = handle
export const POST = handle
export const PATCH = handle
export const DELETE = handle
