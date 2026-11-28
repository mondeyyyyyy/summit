"use client"

import { Mountain, RefreshCw } from "lucide-react"

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-stone-950 p-4 text-center">
      <Mountain className="h-10 w-10 text-stone-700" />
      <h1 className="text-lg font-bold text-stone-200">Something went wrong</h1>
      <p className="max-w-sm text-sm text-stone-500">An unexpected error occurred. Try refreshing.</p>
      <button onClick={reset} className="btn-primary flex items-center gap-2 text-sm">
        <RefreshCw className="h-4 w-4" /> Try again
      </button>
    </div>
  )
}
