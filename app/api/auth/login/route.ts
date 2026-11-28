import { authenticate } from "@/lib/users"
import { createSession } from "@/lib/session"
import { rateLimit } from "@/lib/rate-limit"

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  if (!rateLimit(`login:${ip}`, 10, 60000))
    return Response.json({ error: "Too many attempts, try again in a minute" }, { status: 429 })

  const { username, password } = await req.json()
  if (!username || !password) return Response.json({ error: "Username and password required" }, { status: 400 })
  const result = authenticate(username, password)
  if (!result.ok) return Response.json({ error: result.error }, { status: 401 })
  await createSession(result.id, result.username)
  return Response.json({ id: result.id, username: result.username, role: result.role })
}
