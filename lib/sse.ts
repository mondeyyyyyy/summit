"use client"

import { useEffect, useRef, useCallback } from "react"

type SSEHandler = (event: string, data: unknown) => void

export function useSSE(handler: SSEHandler) {
  const handlerRef = useRef(handler)
  handlerRef.current = handler
  const esRef = useRef<EventSource | null>(null)

  const connect = useCallback(() => {
    if (esRef.current) return
    const es = new EventSource("/api/events")
    esRef.current = es

    const onMessage = (type: string) => (e: MessageEvent) => {
      try { handlerRef.current(type, JSON.parse(e.data)) } catch {}
    }

    es.addEventListener("jobs", onMessage("jobs"))
    es.addEventListener("job_complete", onMessage("job_complete"))
    es.addEventListener("connected", onMessage("connected"))

    es.onerror = () => {
      es.close()
      esRef.current = null
      setTimeout(connect, 5000)
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      esRef.current?.close()
      esRef.current = null
    }
  }, [connect])
}
