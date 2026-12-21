export type SourceState = 'ok' | 'fallback' | 'error'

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
