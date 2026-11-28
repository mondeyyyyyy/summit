import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { AuthProvider } from "@/lib/auth"
import { ToastProvider } from "@/components/toast"
import { ConfirmProvider } from "@/components/confirm"
import { ThemeProvider } from "@/components/theme"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export const metadata: Metadata = {
  title: { default: "Summit", template: "%s — Summit" },
  description: "Dashboard for managing automated homework tasks across platforms",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#0c0a09",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} dark`}>
      <body className="min-h-screen bg-stone-950 text-stone-100 antialiased">
        <ThemeProvider><AuthProvider><ToastProvider><ConfirmProvider>{children}</ConfirmProvider></ToastProvider></AuthProvider></ThemeProvider>
      </body>
    </html>
  )
}
