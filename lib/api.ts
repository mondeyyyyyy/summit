class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function req(path: string, opts?: RequestInit, attempt = 0): Promise<unknown> {
  const res = await fetch(`/api/proxy${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...opts?.headers },
  })
  if (!res.ok) {
    if (res.status === 429 && attempt < 3) {
      const delay = Math.min(2000 * Math.pow(2, attempt), 15000)
      await new Promise(r => setTimeout(r, delay))
      return req(path, opts, attempt + 1)
    }
    if (res.status === 429) throw new ApiError(429, "Rate limited — wait a moment and retry")
    const text = await res.text().catch(() => res.statusText)
    throw new ApiError(res.status, text)
  }
  return res.json()
}

async function directReq(path: string, opts?: RequestInit): Promise<unknown> {
  const res = await fetch(path, {
    ...opts,
    headers: { "Content-Type": "application/json", ...opts?.headers },
  })
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText)
    throw new ApiError(res.status, text)
  }
  return res.json()
}

export const api = {
  me: () => req("/me"),

  accounts: (mine?: boolean) => req(mine ? "/accounts?mine=true" : "/accounts"),
  patchAccount: (id: string, body: Record<string, unknown>) =>
    req(`/accounts/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteAccount: (id: string) =>
    req(`/accounts/${id}`, { method: "DELETE" }),

  login: (body: Record<string, unknown>) =>
    req("/logins", { method: "POST", body: JSON.stringify(body) }),
  loginStatus: (id: string) => req(`/logins/${id}`),
  startTasks: (loginId: string, body: Record<string, unknown>) =>
    req(`/logins/${loginId}/start`, { method: "POST", body: JSON.stringify(body) }),
  setNickname: (loginId: string, noun: string) =>
    req(`/logins/${loginId}/nickname`, { method: "POST", body: JSON.stringify({ noun }) }),

  jobs: () => req("/jobs"),
  job: (id: string) => req(`/jobs/${id}`),
  pauseJob: (id: string) => req(`/jobs/${id}/pause`, { method: "POST" }),
  resumeJob: (id: string) => req(`/jobs/${id}/resume`, { method: "POST" }),
  cancelJob: (id: string) => req(`/jobs/${id}/cancel`, { method: "POST" }),
  retryJob: (id: string) => req(`/jobs/${id}/retry`, { method: "POST" }),

  groups: () => req("/groups"),
  createGroup: (body: Record<string, unknown>) =>
    req("/groups", { method: "POST", body: JSON.stringify(body) }),
  patchGroup: (id: string, body: Record<string, unknown>) =>
    req(`/groups/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteGroup: (id: string) =>
    req(`/groups/${id}`, { method: "DELETE" }),

  schedules: () => req("/schedules"),
  createSchedule: (body: Record<string, unknown>) =>
    req("/schedules", { method: "POST", body: JSON.stringify(body) }),
  patchSchedule: (id: string, body: Record<string, unknown>) =>
    req(`/schedules/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteSchedule: (id: string) =>
    req(`/schedules/${id}`, { method: "DELETE" }),
  patchAllSchedules: (body: Record<string, unknown>) =>
    req("/schedules", { method: "PATCH", body: JSON.stringify(body) }),
  scheduleSettings: (id: string) => req(`/schedules/${id}/settings`),
  patchScheduleSettings: (id: string, body: Record<string, unknown>) =>
    req(`/schedules/${id}/settings`, { method: "PATCH", body: JSON.stringify(body) }),

  settings: () => req("/settings"),
  patchSettings: (body: Record<string, unknown>) =>
    req("/settings", { method: "PATCH", body: JSON.stringify(body) }),
  platformSettings: (platform: string) => req(`/settings/${platform}`),
  patchPlatformSettings: (platform: string, body: Record<string, unknown>) =>
    req(`/settings/${platform}`, { method: "PATCH", body: JSON.stringify(body) }),
  accountSettings: (accountId: string) => req(`/accounts/${accountId}/settings`),
  patchAccountSettings: (accountId: string, body: Record<string, unknown>) =>
    req(`/accounts/${accountId}/settings`, { method: "PATCH", body: JSON.stringify(body) }),

  history: (days = 7) => req(`/history?days=${days}`),
  platforms: () => req("/platforms"),
  slots: () => req("/slots"),

  userSlots: () => directReq("/api/slots"),
  requestSlot: (type: "account" | "schedule") =>
    directReq("/api/slots", { method: "POST", body: JSON.stringify({ type }) }),
  capacity: () => directReq("/api/capacity"),
}

const SPARX_RENAME: Record<string, string> = { "Maths": "Sparx Maths", "Reader": "Sparx Reader", "Science": "Sparx Science" }

export function stripBrand(name: string) {
  const stripped = name.replace(/^SenAI\s+/i, "")
  return SPARX_RENAME[stripped] ?? stripped
}

export const PLATFORM_URLS: Record<string, string> = {
  maths: "https://www.sparxmaths.uk/student",
  reader: "https://www.sparxreader.com",
  science: "https://www.sparxscience.com",
  learning: "https://app.senecalearning.com",
  bedrock: "https://app.bedrocklearning.org",
  mathswatch: "https://vle.mathswatch.co.uk",
  tassomai: "https://app.tassomai.com",
  century: "https://app.century.tech",
  educake: "https://www.educake.co.uk",
  carousel: "https://www.carousel-learning.com",
  drfrost: "https://www.drfrostmaths.com",
}

export { ApiError }
