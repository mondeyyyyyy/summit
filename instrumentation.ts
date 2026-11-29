export function register() {
  if (!process.env.SENAI_API_KEY) {
    console.error("FATAL: SENAI_API_KEY is not set")
    process.exit(1)
  }
  if (!process.env.SESSION_SECRET) {
    console.error("FATAL: SESSION_SECRET is not set")
    process.exit(1)
  }
}
