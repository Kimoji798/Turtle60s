import type { ArchiveIndex, Issue } from '../types'
import type { LightPools } from './light'

const DATA_ROOT = `${import.meta.env.BASE_URL}data/`
const ISSUE_CACHE_KEY = 'turtle60s:last-issue'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isIssue(value: unknown): value is Issue {
  if (!isRecord(value)) return false

  return (
    typeof value.date === 'string' &&
    typeof value.weekday === 'string' &&
    typeof value.lunar === 'string' &&
    Array.isArray(value.digest) &&
    Array.isArray(value.domestic) &&
    Array.isArray(value.international) &&
    Array.isArray(value.weibo) &&
    isRecord(value.joke) &&
    typeof value.joke.text === 'string' &&
    typeof value.joke.source === 'string' &&
    Array.isArray(value.sources)
  )
}

function isArchiveIndex(value: unknown): value is ArchiveIndex {
  return (
    isRecord(value) &&
    Array.isArray(value.issues) &&
    value.issues.every(
      (entry) =>
        isRecord(entry) &&
        typeof entry.date === 'string' &&
        typeof entry.weekday === 'string',
    )
  )
}

function isLightPools(value: unknown): value is LightPools {
  if (
    !isRecord(value) ||
    typeof value.date !== 'string' ||
    typeof value.generatedAt !== 'string' ||
    !isRecord(value.pools)
  ) {
    return false
  }

  const pools = value.pools
  return [
    'duanzi',
    'dad-joke',
    'answer',
    'luck',
    'kfc',
    'fabing',
    'changya',
    'color',
    'chemical',
  ].every((key) => Array.isArray(pools[key]))
}

async function getJson<T>(
  path: string,
  signal?: AbortSignal,
  timeoutMs = 12_000,
): Promise<T> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)

  const abortFromOutside = () => controller.abort()
  signal?.addEventListener('abort', abortFromOutside, { once: true })

  try {
    const response = await fetch(`${DATA_ROOT}${path}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`请求失败：${response.status}`)
    }

    return (await response.json()) as T
  } finally {
    window.clearTimeout(timeout)
    signal?.removeEventListener('abort', abortFromOutside)
  }
}

export async function loadLatestIssue(signal?: AbortSignal): Promise<Issue> {
  const issue = await getJson<unknown>('latest.json', signal)
  if (!isIssue(issue)) {
    throw new Error('日报数据格式不正确')
  }
  return issue
}

const lightPoolsCache = new Map<string, LightPools>()
const lightPoolsRequests = new Map<string, Promise<LightPools>>()

export function getCachedLightPools(date?: string): LightPools | null {
  if (date) return lightPoolsCache.get(date) ?? null
  return [...lightPoolsCache.values()].at(-1) ?? null
}

function cacheLightPools(pools: LightPools): LightPools {
  lightPoolsCache.set(pools.date, pools)
  return pools
}

export function loadLightPools(date?: string): Promise<LightPools> {
  const cached = getCachedLightPools(date)
  if (cached) return Promise.resolve(cached)

  const key = date ?? '__latest__'
  const pending = lightPoolsRequests.get(key)
  if (pending) return pending

  const request = (async () => {
    let pools: LightPools | null = null

    if (date) {
      try {
        const archived = await getJson<unknown>(`archive/light/${date}.json`)
        if (isLightPools(archived) && archived.date === date) {
          pools = archived
        }
      } catch {
        // Older archive entries may predate per-day random pools.
      }
    }

    if (!pools) {
      const latest = await getJson<unknown>('light.json')
      if (!isLightPools(latest)) {
        throw new Error('随机盒子数据格式不正确')
      }
      if (date && latest.date !== date) {
        throw new Error('这一期的随机盒子没有存档')
      }
      pools = latest
    }

    return cacheLightPools(pools)
  })()
  lightPoolsRequests.set(key, request)
  return request.finally(() => {
    lightPoolsRequests.delete(key)
  })
}

export function readCachedIssue(): Issue | null {
  try {
    const raw = window.localStorage.getItem(ISSUE_CACHE_KEY)
    if (!raw) return null
    const issue = JSON.parse(raw) as unknown
    return isIssue(issue) ? issue : null
  } catch {
    return null
  }
}

export function cacheIssue(issue: Issue): void {
  try {
    window.localStorage.setItem(ISSUE_CACHE_KEY, JSON.stringify(issue))
  } catch {
    // Private browsing or a full storage quota should not break the page.
  }
}

export async function loadArchiveIndex(signal?: AbortSignal): Promise<ArchiveIndex> {
  const archive = await getJson<unknown>('archive/index.json', signal)
  if (!isArchiveIndex(archive)) {
    throw new Error('往期索引格式不正确')
  }
  return archive
}

export async function loadArchiveIssue(
  date: string,
  signal?: AbortSignal,
): Promise<Issue> {
  const issue = await getJson<unknown>(`archive/${date}.json`, signal)
  if (!isIssue(issue)) {
    throw new Error('往期数据格式不正确')
  }
  return issue
}
