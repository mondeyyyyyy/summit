import { getSession } from "@/lib/session"
import { getUser } from "@/lib/users"

export async function GET() {
  const session = await getSession()
  if (!session) return Response.json({ error: "Not authenticated" }, { status: 401 })
  const user = getUser(session.id)
  if (!user) return Response.json({ error: "User not found" }, { status: 401 })
  return Response.json(user)
}
