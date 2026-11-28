import { getSession } from "@/lib/session"
import { getUser, listUsers, deleteUser, updateRole, updateSlots, getSlotRequests, clearSlotRequest, resetPassword } from "@/lib/users"

export async function GET() {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const me = getUser(session.id)
  if (!me || me.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 })
  return Response.json(listUsers())
}

export async function PATCH(req: Request) {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const me = getUser(session.id)
  if (!me || me.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 })
  const body = await req.json()
  const { id } = body

  if (body.resetPassword) {
    if (typeof body.resetPassword !== "string" || body.resetPassword.length < 6)
      return Response.json({ error: "Password must be at least 6 characters" }, { status: 400 })
    const ok = resetPassword(id, body.resetPassword)
    if (!ok) return Response.json({ error: "User not found" }, { status: 404 })
    return Response.json({ ok: true })
  }

  if (body.accountSlots != null || body.scheduleSlots != null || body.jobSlots != null) {
    const target = getUser(id)
    if (!target) return Response.json({ error: "User not found" }, { status: 404 })
    const ok = updateSlots(id, body.accountSlots ?? target.accountSlots, body.scheduleSlots ?? target.scheduleSlots, body.jobSlots ?? target.jobSlots)
    if (!ok) return Response.json({ error: "Failed" }, { status: 400 })
    if (body.clearRequest) clearSlotRequest(id, body.clearRequest)
    return Response.json({ ok: true })
  }

  const { role } = body
  if (!id || !["admin", "user"].includes(role)) return Response.json({ error: "Invalid" }, { status: 400 })
  if (id === session.id) return Response.json({ error: "Cannot change own role" }, { status: 400 })
  const ok = updateRole(id, role)
  if (!ok) return Response.json({ error: "User not found" }, { status: 404 })
  return Response.json({ ok: true })
}

export async function DELETE(req: Request) {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const me = getUser(session.id)
  if (!me || me.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 })
  const { id } = await req.json()
  if (!id) return Response.json({ error: "Missing user id" }, { status: 400 })
  if (id === session.id) return Response.json({ error: "Cannot delete yourself" }, { status: 400 })
  const ok = deleteUser(id)
  if (!ok) return Response.json({ error: "Cannot delete this user" }, { status: 400 })
  return Response.json({ ok: true })
}
