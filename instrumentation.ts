export function register() {
  if (!process.env.SENAI_API_KEY) {
    console.error("FATAL: SENAI_API_KEY is not set")
    process.exit(1)
  }
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === "summit-default-secret-change-me") {
    console.warn("WARNING: SESSION_SECRET is not set or using the default — set a secure value in production")
  }
}
