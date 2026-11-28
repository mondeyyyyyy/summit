import { getSession } from "@/lib/session"
import { getUser } from "@/lib/users"

const API = process.env.SENAI_API_URL || "https://api.senai.bot"
const KEY = process.env.SENAI_API_KEY || ""

export const dynamic = "force-dynamic"

export async function GET() {
  const session = await getSession()
  if (!session) return new Response("Unauthorized", { status: 401 })
  const user = getUser(session.id)
  if (!user) return new Response("Unauthorized", { status: 401 })

  const encoder = new TextEncoder()
  let closed = false

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
        } catch { closed = true }
      }

      send("connected", { ts: Date.now() })

      let prevJobIds = new Set<string>()

      const poll = async () => {
        if (closed) return
        try {
          const res = await fetch(`${API}/jobs`, {
            headers: { Authorization: `Bearer ${KEY}` },
          })
          if (!res.ok) return
          const { jobs } = await res.json() as { jobs: Array<{ id: string; task: string; progress?: { percent?: number; error?: string } }> }
          const filtered = user.role === "admin" ? jobs : jobs.filter(j => user.accountIds.includes(j.id))
          const currentIds = new Set(filtered.map(j => j.id))

          for (const prev of prevJobIds) {
            if (!currentIds.has(prev)) send("job_complete", { id: prev })
          }

          send("jobs", filtered.map(j => ({
            id: j.id,
            task: j.task,
            percent: j.progress?.percent,
            error: j.progress?.error,
          })))

          prevJobIds = currentIds
        } catch {}
      }

      await poll()
      const id = setInterval(poll, 10000)

      const heartbeat = setInterval(() => {
        if (closed) return
        try { controller.enqueue(encoder.encode(": heartbeat\n\n")) }
        catch { closed = true }
      }, 30000)

      // cleanup when client disconnects
      const cleanup = () => {
        closed = true
        clearInterval(id)
        clearInterval(heartbeat)
        try { controller.close() } catch {}
      }

      // The stream will close when the client disconnects
      // We detect this via the enqueue throwing
      setTimeout(() => {
        if (closed) cleanup()
      }, 300000) // max 5 min connection

      // Store cleanup for AbortController
      ;(controller as unknown as { _cleanup: () => void })._cleanup = cleanup
    },
    cancel() {
      closed = true
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  })
}
