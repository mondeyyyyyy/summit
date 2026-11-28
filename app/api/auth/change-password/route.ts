import { getSession } from "@/lib/session"
import { changePassword } from "@/lib/users"

export async function POST(req: Request) {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { currentPassword, newPassword } = await req.json()
  if (!currentPassword || !newPassword)
    return Response.json({ error: "Both fields required" }, { status: 400 })
  const result = changePassword(session.id, currentPassword, newPassword)
  if (!result.ok) return Response.json({ error: result.error }, { status: 400 })
  return Response.json({ ok: true })
}
