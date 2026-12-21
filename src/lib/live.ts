const API_ROOT = 'https://60s.viki.moe/v2'

export type LightCategoryKey =
  | 'dad-joke'
  | 'answer'
  | 'luck'
  | 'kfc'
  | 'fabing'
  | 'changya'
  | 'color'
  | 'chemical'

export interface LightCategoryDef {
  key: LightCategoryKey
  label: string
}

export const LIGHT_CATEGORIES: LightCategoryDef[] = [
  { key: 'dad-joke', label: '冷笑话' },
  { key: 'answer', label: '答案之书' },
  { key: 'luck', label: '运势' },
  { key: 'kfc', label: '疯狂星期四' },
  { key: 'fabing', label: '发病文学' },
  { key: 'changya', label: '听一首' },
  { key: 'color', label: '颜色' },
  { key: 'chemical', label: '化学' },
]

const LIGHT_PATHS: Record<LightCategoryKey, string> = {
  'dad-joke': 'dad-joke',
  answer: 'answer',
  luck: 'luck',
  kfc: 'kfc',
  fabing: 'fabing',
  changya: 'changya',
  color: 'color/random',
  chemical: 'chemical',
}

export interface LightSwatch {
  hex: string
  name: string
}

export interface LightItem {
  category: LightCategoryKey
  title: string
  body: string
  meta?: string
  extra?: string
  link?: string
  linkLabel?: string
  image?: string
  audioUrl?: string
  swatches?: LightSwatch[]
}

export interface LiveJoke {
  text: string
  source: string
}

type LiveErrorKind = 'rate-limit' | 'timeout' | 'network' | 'upstream' | 'empty'

export class LiveContentError extends Error {
  kind: LiveErrorKind

  constructor(kind: LiveErrorKind, message: string) {
    super(message)
    this.name = 'LiveContentError'
    this.kind = kind
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

function safeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined

  try {
    const url = new URL(value)
    if (url.protocol === 'http:' || url.protocol === 'https:') return value
  } catch {
    // Ignore malformed URLs from upstream data.
  }

  return undefined
}

function safeMediaUrl(value: unknown): string | undefined {
  const url = safeHttpUrl(value)
  if (!url) return undefined
  return url.startsWith('http://') ? `https://${url.slice(7)}` : url
}

function safeHex(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  return /^#[0-9a-fA-F]{3,8}$/.test(value) ? value.toUpperCase() : undefined
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return ''
  const rounded = Math.floor(seconds)
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`
}

function withIndex(base: string, index: number | null): string {
  return index === null ? base : `${base} · 第 ${index + 1} 条`
}

function normalizeLightItem(
  category: LightCategoryKey,
  value: unknown,
): LightItem {
  const raw = asRecord(value) ?? {}

  switch (category) {
    case 'dad-joke': {
      return {
        category,
        title: '冷笑话',
        body: asString(raw.content),
        meta: withIndex('Dad Joke', asNumber(raw.index)),
      }
    }

    case 'answer': {
      const answerEn = asString(raw.answer_en)
      return {
        category,
        title: '答案之书',
        body: asString(raw.answer),
        meta: withIndex('答案之书', asNumber(raw.index)),
        extra: answerEn || undefined,
      }
    }

    case 'luck': {
      const rank = asNumber(raw.luck_rank)
      return {
        category,
        title: asString(raw.luck_desc) || '今日运势',
        body: asString(raw.luck_tip),
        meta: rank === null ? undefined : `运势指数 ${rank}/10`,
      }
    }

    case 'kfc': {
      return {
        category,
        title: '疯狂星期四',
        body: asString(raw.kfc),
        meta: withIndex('v50 文案', asNumber(raw.index)),
      }
    }

    case 'fabing': {
      return {
        category,
        title: '发病文学',
        body: asString(raw.saying),
        meta: '互联网整活文案',
      }
    }

    case 'changya': {
      const song = asRecord(raw.song) ?? {}
      const user = asRecord(raw.user) ?? {}
      const audio = asRecord(raw.audio) ?? {}
      const nickname = asString(user.nickname)
      const singer = asString(song.singer)
      const rawDuration = asNumber(audio.duration)
      const durationSeconds =
        rawDuration === null
          ? null
          : rawDuration > 3600
            ? rawDuration / 1000
            : rawDuration
      const duration = formatDuration(durationSeconds)
      const lyrics = asStringArray(song.lyrics).slice(0, 4).join('\n')

      return {
        category,
        title: asString(song.name) || '唱鸭随机翻唱',
        body: singer ? `原唱：${singer}` : '随机翻唱',
        meta: [nickname ? `翻唱：${nickname}` : '', duration ? `时长 ${duration}` : '']
          .filter(Boolean)
          .join(' · '),
        extra: lyrics || undefined,
        audioUrl: safeMediaUrl(audio.url),
        link: safeHttpUrl(audio.link),
        linkLabel: '在线收听',
      }
    }

    case 'color': {
      const hex = safeHex(raw.hex) ?? ''
      const name = asString(raw.name) || '随机颜色'
      const rgb = asRecord(raw.rgb) ?? {}
      const complementary = safeHex(raw.complementary)

      const swatches: LightSwatch[] = [{ hex, name }]
      if (complementary) swatches.push({ hex: complementary, name: '互补色' })

      return {
        category,
        title: name,
        body: hex,
        meta: asString(rgb.string) || undefined,
        swatches,
      }
    }

    case 'chemical': {
      const id = asNumber(raw.id)
      const name = asString(raw.name) || '随机化学物质'
      const formula = asString(raw.formula)
      const mass = asNumber(raw.mass)
      const monoMass = asNumber(raw.monoisotopicMass)

      return {
        category,
        title: name,
        body: formula ? `分子式：${formula}` : '',
        meta: mass === null ? undefined : `质量 ${mass}`,
        extra: monoMass === null ? undefined : `单同位素质量 ${monoMass}`,
        image: safeHttpUrl(raw.image),
        link:
          id === null
            ? undefined
            : `https://www.chemspider.com/Chemical-Structure.${id}.html`,
        linkLabel: '在 ChemSpider 查看',
      }
    }
  }
}

async function fetchLiveData(
  path: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 12_000)
  const abortFromOutside = () => controller.abort()
  signal?.addEventListener('abort', abortFromOutside, { once: true })

  try {
    let response: Response

    try {
      response = await fetch(
        `${API_ROOT}/${path}?encoding=json&t=${Date.now()}`,
        {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        },
      )
    } catch (error) {
      if (controller.signal.aborted && !signal?.aborted) {
        throw new LiveContentError('timeout', '这次没抽出来，再试一次')
      }
      if (signal?.aborted) throw error
      throw new LiveContentError('network', '网络不太稳，稍后再试')
    }

    if (response.status === 429) {
      throw new LiveContentError('rate-limit', '60s 接口限流了，稍后再换一条')
    }
    if (!response.ok) {
      throw new LiveContentError('upstream', '60s 接口暂时没响应')
    }

    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      throw new LiveContentError('upstream', '60s 接口返回的内容看不懂')
    }

    const record = asRecord(payload)
    const code = asNumber(record?.code)
    if (code !== null && code !== 200) {
      throw new LiveContentError('upstream', '60s 接口暂时没响应')
    }

    const data = record?.data
    if (data === null || data === undefined) {
      throw new LiveContentError('empty', '这次没抽到内容，再试一次')
    }

    return data
  } finally {
    window.clearTimeout(timeout)
    signal?.removeEventListener('abort', abortFromOutside)
  }
}

export async function fetchLightItem(
  category: LightCategoryKey,
  signal?: AbortSignal,
): Promise<LightItem> {
  const data = await fetchLiveData(LIGHT_PATHS[category], signal)

  if (category === 'chemical') {
    const raw = asRecord(data) ?? {}
    if (!asString(raw.name) && !asString(raw.formula)) {
      throw new LiveContentError('empty', '这次没抽到化学物质资料，再试一次')
    }
  }

  const item = normalizeLightItem(category, data)
  if (!item.body && !item.extra && !item.image) {
    throw new LiveContentError('empty', '这次没抽到内容，再试一次')
  }
  return item
}

export async function fetchLiveJoke(signal?: AbortSignal): Promise<LiveJoke> {
  const data = await fetchLiveData('duanzi', signal)
  const text = asString(asRecord(data)?.duanzi)

  if (!text) {
    throw new LiveContentError('empty', '这次没抽到段子，再试一次')
  }

  return { text, source: '60s 段子接口' }
}

export function getLiveErrorMessage(error: unknown): string {
  if (error instanceof LiveContentError) return error.message
  if (error instanceof DOMException && error.name === 'AbortError') {
    return '这次没抽出来，再试一次'
  }
  return '这次没抽出来，再试一次'
}
