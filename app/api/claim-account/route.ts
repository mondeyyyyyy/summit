import { getSession } from "@/lib/session"
import { getUser, addAccountId, removeAccountId, syncAccountIds } from "@/lib/users"

export async function GET() {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const user = getUser(session.id)
  if (!user) return Response.json({ error: "Not found" }, { status: 401 })
  return Response.json({ accountIds: user.accountIds })
}

export async function POST(req: Request) {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const user = getUser(session.id)
  if (!user) return Response.json({ error: "Not found" }, { status: 401 })
  const { accountId, claim } = await req.json()
  if (!accountId) return Response.json({ error: "Missing accountId" }, { status: 400 })
  if (claim) addAccountId(session.id, accountId)
  else removeAccountId(session.id, accountId)
  return Response.json({ ok: true })
}

export async function PUT(req: Request) {
  const session = await getSession()
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const user = getUser(session.id)
  if (!user) return Response.json({ error: "Not found" }, { status: 401 })
  const { accountIds } = await req.json()
  if (!Array.isArray(accountIds)) return Response.json({ error: "Invalid" }, { status: 400 })
  syncAccountIds(session.id, accountIds)
  return Response.json({ ok: true })
}
