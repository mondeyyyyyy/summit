import { getSession } from "@/lib/session"
import { getUser } from "@/lib/users"

const BASE = "https://senai.uk/api/v1"
const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
const URGENT_RESERVE = 0.25

export async function GET() {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const user = getUser(session.id)
  if (!user) return Response.json({ error: "Not found" }, { status: 401 })

  const key = process.env.SENAI_API_KEY
  if (!key) return Response.json({ error: "API key not configured" }, { status: 500 })

  try {
    const [meRes, schedRes] = await Promise.all([
      fetch(`${BASE}/me`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) }),
      fetch(`${BASE}/schedules`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) }),
    ])
    if (!meRes.ok || !schedRes.ok) return Response.json({ error: "API error" }, { status: 502 })

    const me = await meRes.json()
    const schedData = await schedRes.json()
    const schedules = schedData.schedules ?? []

    const dailyLimit = me.limits?.jobs_per_day ?? 50
    const reservedForUrgent = Math.ceil(dailyLimit * URGENT_RESERVE)
    const schedulable = dailyLimit - reservedForUrgent

    const capacity: Record<string, { scheduled: number; limit: number; available: number; urgent: number }> = {}
    for (const day of DAYS) {
      const scheduled = schedules.filter((s: { day: string; enabled: boolean }) => s.day === day && s.enabled).length
      capacity[day] = {
        scheduled,
        limit: schedulable,
        available: Math.max(0, schedulable - scheduled),
        urgent: reservedForUrgent,
      }
    }

    return Response.json({
      dailyLimit,
      reservedForUrgent,
      schedulable,
      jobsToday: me.jobs_today ?? 0,
      capacity,
    })
  } catch {
    return Response.json({ error: "Failed to fetch capacity" }, { status: 502 })
  }
}
