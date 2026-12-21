export type SourceState = 'ok' | 'fallback' | 'error' | 'partial'

export interface SourceStatus {
  id: string
  label: string
  status: SourceState
  detail?: string
}

export interface Story {
  title: string
  url: string
  source: string
  summary?: string
  publishedAt?: string
  timeLabel?: string
}

export interface WeiboItem {
  title: string
  url: string
  hotValue?: number
}

export interface Joke {
  text: string
  source: string
}

export interface HistoryItem {
  title: string
  year: string
  description: string
  eventType?: string
  link?: string | null
}

export interface HistoryData {
  date: string
  items: HistoryItem[]
}

export interface BingWallpaper {
  title: string
  headline?: string
  description?: string
  cover: string
  cover4k?: string | null
  copyright?: string
}

export interface Hitokoto {
  text: string
  index: number
}

export interface WeatherCity {
  name: string
  location: string
  condition: string
  temperature: number
  high?: number | null
  low?: number | null
  humidity?: number | null
  windDirection?: string
  windPower?: string
  aqi?: number | null
  airQuality?: string
  updated?: string | null
  updatedAt?: string | null
}

export interface Issue {
  version: number
  date: string
  weekday: string
  lunar: string
  digest: string[]
  domestic: Story[]
  international: Story[]
  weibo: WeiboItem[]
  joke: Joke
  image: string | null
  sourceUpdatedAt: string | null
  sourceUpdatedLabel: string | null
  generatedAt: string
  sources: SourceStatus[]
  history?: HistoryData
  bing?: BingWallpaper
  hitokoto?: Hitokoto
  weather?: WeatherCity[]
}

export interface ArchiveEntry {
  date: string
  weekday: string
  generatedAt: string
}

export interface ArchiveIndex {
  generatedAt: string
  issues: ArchiveEntry[]
}
