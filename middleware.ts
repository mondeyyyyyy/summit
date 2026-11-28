import { NextResponse, type NextRequest } from "next/server"

export function middleware(req: NextRequest) {
  if (
    req.nextUrl.pathname.startsWith("/api/") &&
    ["POST", "PATCH", "PUT", "DELETE"].includes(req.method)
  ) {
    const ct = req.headers.get("content-type") || ""
    if (!ct.includes("application/json")) {
      return NextResponse.json({ error: "Invalid content type" }, { status: 415 })
    }
  }
  return NextResponse.next()
}

export const config = {
  matcher: "/api/:path*",
}
