import type { NewsChannelKey } from './news'
import type {
  ChannelData,
  ChannelItem,
  ChannelView,
  WeiboItem,
} from '../types'

export type LiveChannelKey =
  | 'zhihu'
  | 'douyin'
  | 'bili'
  | 'rednote'
  | 'dongchedi'
  | 'tieba'
  | 'toutiao'
  | 'baidu-hot'
  | 'maoyan'

interface LiveChannelConfig {
  views: { key: string; label: string }[]
  path: (viewKey: string) => string
}

const LIVE_API_BASES = [
  'https://60s.viki.moe',
  'https://60s.crystelf.top',
  'https://60s.zellon.top',
  'https://60s.okbaike.com',
]

const LIVE_CHANNEL_CONFIG: Record<LiveChannelKey, LiveChannelConfig> = {
  zhihu: {
    views: [{ key: 'hot', label: '热榜' }],
    path: () => 'zhihu',
  },
  douyin: {
    views: [{ key: 'hot', label: '热榜' }],
    path: () => 'douyin',
  },
  bili: {
    views: [{ key: 'hot', label: '热榜' }],
    path: () => 'bili',
  },
  rednote: {
    views: [{ key: 'hot', label: '热榜' }],
    path: () => 'rednote',
  },
  dongchedi: {
    views: [{ key: 'hot', label: '热榜' }],
    path: () => 'dongchedi',
  },
  tieba: {
    views: [{ key: 'hot', label: '热榜' }],
    path: () => 'baidu/tieba',
  },
  toutiao: {
    views: [{ key: 'hot', label: '热榜' }],
    path: () => 'toutiao',
  },
  'baidu-hot': {
    views: [{ key: 'hot', label: '热搜' }],
    path: () => 'baidu/hot',
  },
  maoyan: {
    views: [
      { key: 'movie', label: '实时票房' },
      { key: 'tv', label: '电视收视' },
      { key: 'web', label: '网播热度' },
    ],
    path: (viewKey) => `maoyan/realtime/${viewKey}`,
  },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function decodeHtml(value: string): string {
  if (!value.includes('&')) return value
  return (
    new DOMParser().parseFromString(value, 'text/html').documentElement
      .textContent ?? value
  )
}

function cleanText(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return ''
  return decodeHtml(String(value)).replace(/\s+/g, ' ').trim()
}

function clip(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

function cleanUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  return undefined
}

function channelEntry(
  title: unknown,
  url?: unknown,
  meta?: unknown,
  subtitle?: unknown,
): ChannelItem | null {
  const cleanTitle = clip(cleanText(title), 140)
  if (!cleanTitle) return null
  const entry: ChannelItem = { title: cleanTitle }
  const cleanLink = cleanUrl(url)
  if (cleanLink) entry.url = cleanLink
  const cleanMeta = cleanText(meta)
  if (cleanMeta) entry.meta = clip(cleanMeta, 80)
  const cleanSubtitle = cleanText(subtitle)
  if (cleanSubtitle) entry.subtitle = clip(cleanSubtitle, 220)
  return entry
}

export function isLiveChannel(channel: NewsChannelKey): channel is LiveChannelKey {
  return channel in LIVE_CHANNEL_CONFIG
}

export function isLiveChannelView(
  channel: LiveChannelKey,
  viewKey: string,
): boolean {
  return LIVE_CHANNEL_CONFIG[channel].views.some((view) => view.key === viewKey)
}

export function mergeLiveChannelDefaults(
  channel: LiveChannelKey,
  label: string,
  current?: ChannelData,
): ChannelData {
  const config = LIVE_CHANNEL_CONFIG[channel]
  const existing = current?.views ?? []
  const views: ChannelView[] = [...existing]
  for (const definition of config.views) {
    if (!views.some((item) => item.key === definition.key)) {
      views.push({ ...definition, items: [] })
    }
  }
  return { label: current?.label ?? label, views }
}

async function getLiveJson(path: string): Promise<unknown> {
  let lastError: unknown = new Error('接口请求失败')
  for (const base of LIVE_API_BASES) {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 10_000)
    try {
      const response = await fetch(
        `${base}/v2/${path}${path.includes('?') ? '&' : '?'}encoding=json`,
        {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        },
      )
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const payload = (await response.json()) as unknown
      if (!isRecord(payload) || payload.code !== 200) {
        throw new Error('接口返回格式不正确')
      }
      return payload.data
    } catch (error) {
      lastError = error
    } finally {
      window.clearTimeout(timeout)
    }
  }
  throw lastError
}

export function normalizeLiveWeibo(data: unknown): WeiboItem[] {
  if (!Array.isArray(data)) return []
  const items: WeiboItem[] = []
  for (const row of data.slice(0, 10)) {
    if (!isRecord(row)) continue
    const title = clip(cleanText(row.title), 140)
    if (!title) continue
    const url =
      cleanUrl(row.link) ??
      `https://s.weibo.com/weibo?q=${encodeURIComponent(title)}`
    const hotValue = Number(row.hot_value)
    items.push({
      title,
      url,
      hotValue: Number.isFinite(hotValue) ? hotValue : undefined,
    })
  }
  return items
}

function normalizeChannelItems(
  channel: LiveChannelKey,
  viewKey: string,
  data: unknown,
): ChannelItem[] {
  if (channel === 'maoyan') {
    if (!isRecord(data)) return []
    const rows = data.list
    if (!Array.isArray(rows)) return []
    const items: ChannelItem[] = []
    for (const row of rows.slice(0, 10)) {
      if (!isRecord(row)) continue
      let entry: ChannelItem | null
      if (viewKey === 'movie') {
        entry = channelEntry(
          row.movie_name,
          undefined,
          row.box_office_desc,
          row.release_info,
        )
      } else if (viewKey === 'tv') {
        const marketRate = row.market_rate
        entry = channelEntry(
          row.programme_name,
          undefined,
          typeof marketRate === 'number' ? `收视率 ${marketRate}%` : undefined,
          row.channel_name,
        )
      } else {
        entry = channelEntry(
          row.series_name,
          undefined,
          row.curr_heat_desc,
          row.release_info,
        )
      }
      if (entry) items.push(entry)
    }
    return items
  }

  if (!Array.isArray(data)) return []
  const items: ChannelItem[] = []
  for (const row of data.slice(0, 10)) {
    if (!isRecord(row)) continue
    let entry: ChannelItem | null = null
    if (channel === 'zhihu') {
      entry = channelEntry(
        row.title,
        row.link,
        row.hot_value_desc,
        row.detail,
      )
    } else if (channel === 'douyin') {
      entry = channelEntry(
        row.title,
        row.link,
        row.hot_value !== undefined ? `热度 ${row.hot_value}` : undefined,
        row.title,
      )
    } else if (channel === 'bili') {
      entry = channelEntry(row.title, row.link, 'B站热搜')
    } else if (channel === 'rednote') {
      entry = channelEntry(row.title, row.link, row.score)
    } else if (channel === 'dongchedi') {
      entry = channelEntry(row.title, row.url, row.score_desc)
    } else if (channel === 'tieba') {
      entry = channelEntry(
        row.title,
        row.url,
        row.score_desc ? `讨论 ${row.score_desc}` : undefined,
        row.desc,
      )
    } else if (channel === 'toutiao') {
      entry = channelEntry(
        row.title,
        row.link,
        row.hot_value !== undefined ? `热度 ${row.hot_value}` : undefined,
      )
    } else if (channel === 'baidu-hot') {
      entry = channelEntry(
        row.title,
        row.url,
        row.score_desc ? `热度 ${row.score_desc}` : undefined,
        row.desc,
      )
    }
    if (entry) items.push(entry)
  }
  return items
}

export async function fetchLiveWeibo(): Promise<WeiboItem[]> {
  return normalizeLiveWeibo(await getLiveJson('weibo'))
}

export async function fetchLiveChannel(
  channel: LiveChannelKey,
  viewKey: string,
): Promise<ChannelItem[]> {
  const config = LIVE_CHANNEL_CONFIG[channel]
  return normalizeChannelItems(
    channel,
    viewKey,
    await getLiveJson(config.path(viewKey)),
  )
}
