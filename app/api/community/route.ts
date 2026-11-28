import { getSession } from "@/lib/session"
import { listUsers } from "@/lib/users"

export async function GET() {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const key = process.env.SENAI_API_KEY
  if (!key) return Response.json({ error: "Not configured" }, { status: 500 })

  let data: { jobs?: { platform: string; platform_name: string; task: string; via: string; at: string }[] }
  try {
    const res = await fetch("https://senai.uk/api/v1/history?days=7", {
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) return Response.json({ error: "Upstream error" }, { status: 502 })
    data = await res.json()
  } catch {
    return Response.json({ error: "Upstream unreachable" }, { status: 502 })
  }

  const users = listUsers()
  const platformOwner: Record<string, string> = {}
  for (const u of users) {
    for (const p of u.platforms) {
      platformOwner[p] = u.username
    }
  }

  const feed = (data.jobs ?? []).map(e => ({
    task: e.task,
    platform: e.platform,
    platform_name: e.platform_name,
    via: e.via,
    at: e.at,
    username: platformOwner[e.platform] || "Someone",
  }))

  return Response.json({ feed })
}
