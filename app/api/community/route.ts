import { getSession } from "@/lib/session"
import { listUsers } from "@/lib/users"
import { getCommunityFeed } from "@/lib/community"

export async function GET() {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const key = process.env.SENAI_API_KEY
  if (!key) return Response.json({ error: "Not configured" }, { status: 500 })

  const summitEntries = getCommunityFeed()

  let historyJobs: { platform: string; platform_name: string; task: string; via: string; at: string }[] = []
  try {
    const res = await fetch("https://senai.uk/api/v1/history?days=7", {
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10000),
    })
    if (res.ok) {
      const data = await res.json()
      historyJobs = data.jobs ?? []
    }
  } catch {}

  // Build Summit username lookup from tracked entries
  const summitLookup = new Map<string, string>()
  for (const e of summitEntries) {
    summitLookup.set(`${e.platform}|${e.task}`, e.username)
  }

  // Build platform → list of owners for fallback attribution
  const users = listUsers()
  const platformOwners: Record<string, string[]> = {}
  for (const u of users) {
    for (const p of u.platforms) {
      ;(platformOwners[p] ??= []).push(u.username)
    }
  }

  const feed = historyJobs.map(e => {
    const tracked = summitLookup.get(`${e.platform}|${e.task}`)
    if (tracked) return { ...e, username: tracked }
    const owners = platformOwners[e.platform] || []
    return { ...e, username: owners.length === 1 ? owners[0] : null }
  })

  return Response.json({ feed })
}
