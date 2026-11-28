import { Mountain } from "lucide-react"
import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-stone-950 p-4 text-center">
      <Mountain className="h-10 w-10 text-stone-700" />
      <h1 className="text-lg font-bold text-stone-200">Page not found</h1>
      <p className="text-sm text-stone-500">The page you're looking for doesn't exist.</p>
      <Link href="/" className="btn-primary text-sm">Go to Dashboard</Link>
    </div>
  )
}
