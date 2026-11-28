import { createUser } from "@/lib/users"
import { createSession } from "@/lib/session"
import { rateLimit } from "@/lib/rate-limit"

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  if (!rateLimit(`register:${ip}`, 5, 60000))
    return Response.json({ error: "Too many attempts, try again in a minute" }, { status: 429 })

  const { username, password } = await req.json()
  if (!username || !password) return Response.json({ error: "Username and password required" }, { status: 400 })
  const result = createUser(username, password)
  if (!result.ok) return Response.json({ error: result.error }, { status: 400 })
  await createSession(result.id, username)
  return Response.json({ id: result.id, role: result.role })
}
