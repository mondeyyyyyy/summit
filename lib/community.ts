import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs"
import { join } from "path"

interface CommunityEntry {
  username: string
  task: string
  platform: string
  platform_name: string
  via: string
  at: string
}

interface JobOwner {
  userId: string
  username: string
}

const DATA_DIR = process.env.DATA_DIR || join(process.cwd(), "data")
const FEED_FILE = join(DATA_DIR, "community-feed.json")
const OWNERS_FILE = join(DATA_DIR, "job-owners.json")

function loadFeed(): CommunityEntry[] {
  try { return JSON.parse(readFileSync(FEED_FILE, "utf-8")) }
  catch { return [] }
}

function saveFeed(feed: CommunityEntry[]) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(FEED_FILE, JSON.stringify(feed, null, 2))
}

function loadOwners(): Record<string, JobOwner> {
  try { return JSON.parse(readFileSync(OWNERS_FILE, "utf-8")) }
  catch { return {} }
}

function saveOwners(owners: Record<string, JobOwner>) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(OWNERS_FILE, JSON.stringify(owners))
}

export function trackJobStart(jobId: string, userId: string, username: string) {
  const owners = loadOwners()
  owners[jobId] = { userId, username }
  saveOwners(owners)
}

export function recordJobDone(jobId: string, task: string, platform: string, platformName: string) {
  const owners = loadOwners()
  const owner = owners[jobId]
  if (!owner) return
  delete owners[jobId]
  saveOwners(owners)
  const feed = loadFeed()
  feed.unshift({ username: owner.username, task, platform, platform_name: platformName, via: "summit", at: new Date().toISOString() })
  if (feed.length > 200) feed.length = 200
  saveFeed(feed)
}

export function getCommunityFeed(days = 7): CommunityEntry[] {
  const cutoff = Date.now() - days * 86400000
  return loadFeed().filter(e => new Date(e.at).getTime() > cutoff)
}
