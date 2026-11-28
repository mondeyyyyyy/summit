import { createHmac } from "crypto"
import { cookies } from "next/headers"

const SECRET = process.env.SESSION_SECRET || "summit-default-secret-change-me"
const COOKIE = "summit_session"

function sign(payload: string): string {
  const sig = createHmac("sha256", SECRET).update(payload).digest("hex")
  return `${Buffer.from(payload).toString("base64url")}.${sig}`
}

function verify(token: string): string | null {
  const [b64, sig] = token.split(".")
  if (!b64 || !sig) return null
  const payload = Buffer.from(b64, "base64url").toString()
  const expected = createHmac("sha256", SECRET).update(payload).digest("hex")
  if (sig !== expected) return null
  return payload
}

export async function createSession(userId: string, username: string) {
  const payload = JSON.stringify({ id: userId, username, iat: Date.now() })
  const token = sign(payload)
  const jar = await cookies()
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  })
}

export async function getSession(): Promise<{ id: string; username: string } | null> {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (!token) return null
  const raw = verify(token)
  if (!raw) return null
  try {
    const { id, username } = JSON.parse(raw)
    return { id, username }
  } catch {
    return null
  }
}

export async function destroySession() {
  const jar = await cookies()
  jar.delete(COOKIE)
}
