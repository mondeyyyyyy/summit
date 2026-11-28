import { getSession } from "@/lib/session"
import { getUser, requestSlots, getSlotRequests, countAccountSlots } from "@/lib/users"
import { getJobsUsedToday } from "@/lib/job-tracker"

export async function GET() {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const user = getUser(session.id)
  if (!user) return Response.json({ error: "Not found" }, { status: 401 })
  return Response.json({
    accountSlots: user.accountSlots,
    scheduleSlots: user.scheduleSlots,
    jobSlots: user.jobSlots,
    accountsUsed: countAccountSlots(user.platforms),
    schedulesUsed: user.scheduleIds.length,
    jobsUsedToday: getJobsUsedToday(session.id),
    requests: user.role === "admin" ? getSlotRequests() : undefined,
  })
}

export async function POST(req: Request) {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const user = getUser(session.id)
  if (!user) return Response.json({ error: "Not found" }, { status: 401 })
  const { type } = await req.json()
  if (type !== "account" && type !== "schedule" && type !== "job") return Response.json({ error: "Invalid type" }, { status: 400 })
  const ok = requestSlots(session.id, user.username, type)
  if (!ok) return Response.json({ error: "Request already pending" }, { status: 409 })
  return Response.json({ ok: true })
}
