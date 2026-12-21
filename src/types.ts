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

export interface ChannelItem {
  title: string
  url?: string
  meta?: string
  subtitle?: string
  price?: number
  change?: number
  changePct?: number
  market?: string
}

export interface ChannelView {
  key: string
  label: string
  items: ChannelItem[]
}

export interface ChannelData {
  label: string
  views: ChannelView[]
}

export interface GoldMetal {
  name: string
  sellPrice: string
  todayPrice?: string
  highPrice?: string
  lowPrice?: string
  unit?: string
  updated?: string
  change?: number
  changePct?: number
}

export interface GoldStore {
  brand: string
  product?: string
  price: string
  unit?: string
}

export interface GoldBank {
  bank: string
  product?: string
  price: string
  unit?: string
}

export interface GoldRecycle {
  type: string
  price: string
  purity?: string
  unit?: string
}

export interface GoldData {
  date?: string
  metals: GoldMetal[]
  stores: GoldStore[]
  banks: GoldBank[]
  recycle: GoldRecycle[]
}

export interface MetalQuoteItem {
  name: string
  price: string
  unit: string
  change?: number
  changePct?: number
}

export interface MetalQuoteData {
  date?: string
  updated?: string
  items: MetalQuoteItem[]
}

export interface OilItem {
  name: string
  price: number
  unit: string
  change?: number
  changePct?: number
}

export interface OilData {
  region: string
  updated?: string
  link?: string | null
  nextAdjustment?: string
  trend?: string
  items: OilItem[]
}

export interface ExchangeItem {
  currency: string
  label: string
  rate: number
  multiplier: number
  unit: string
  change?: number
  changePct?: number
}

export interface ExchangeData {
  base: string
  updated?: string
  previousDate?: string | null
  items: ExchangeItem[]
}

export interface WeatherForecastDay {
  date: string
  weekday: string
  condition: string
  high: number
  low: number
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
  forecast?: WeatherForecastDay[]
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
  weiboEntertainment?: WeiboItem[]
  joke: Joke
  image: string | null
  sourceUpdatedAt: string | null
  sourceUpdatedLabel: string | null
  generatedAt: string
  sources: SourceStatus[]
  tip?: string
  history?: HistoryData
  bing?: BingWallpaper
  hitokoto?: Hitokoto
  weather?: WeatherCity[]
  channels?: Record<string, ChannelData>
  gold?: GoldData
  silver?: MetalQuoteData
  copper?: MetalQuoteData
  oil?: OilData
  exchange?: ExchangeData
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
