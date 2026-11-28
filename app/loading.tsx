import { Mountain } from "lucide-react"

export default function Loading() {
  return (
    <div className="flex h-screen items-center justify-center bg-stone-950 text-stone-400">
      <Mountain className="mr-2 h-5 w-5 animate-pulse text-amber-500" />
      Loading…
    </div>
  )
}
