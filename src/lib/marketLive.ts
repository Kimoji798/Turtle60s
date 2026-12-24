import { todayInShanghai } from './dates'
import type {
  ExchangeData,
  ExchangeItem,
  GoldBank,
  GoldData,
  GoldMetal,
  GoldRecycle,
  GoldStore,
  MetalQuoteData,
  MetalQuoteItem,
  OilData,
  OilItem,
} from '../types'

export type MarketTabKey = 'gold' | 'silver' | 'copper' | 'oil' | 'exchange'

type UnknownRecord = Record<string, unknown>

interface LiveMarketResult<T> {
  data: T
  source?: string
}

const SIXTY_BASES = [
  'https://60s.zellon.top',
  'https://60s.okbaike.com',
  'https://60s.viki.moe',
  'https://60s.crystelf.top',
]

// Some mirrors occasionally return shifted gold rows. Gold is validated and
// prefers the primary API, while other endpoints prefer the faster mirror.
const GOLD_BASES = [
  'https://60s.viki.moe',
  'https://60s.zellon.top',
  'https://60s.okbaike.com',
  'https://60s.crystelf.top',
]

const GOLD_BOUNDS: Record<string, [number, number]> = {
  '今日金价': [300, 2000],
  '黄金价格': [300, 2000],
  '黄金_9999': [300, 2000],
  '黄金_T+D': [300, 2000],
  '伦敦金(现货黄金)': [800, 5000],
  '纽约黄金(美国)': [800, 5000],
  '白银价格': [3, 100],
  '铂金价格': [50, 2000],
  '钯金价格': [50, 2000],
}

function isValidGoldData(data: UnknownRecord): boolean {
  if (!Array.isArray(data.metals)) return false
  const metals = new Map<string, UnknownRecord>()
  for (const row of data.metals) {
    if (isRecord(row) && text(row.name)) metals.set(text(row.name), row)
  }
  for (const [name, [lower, upper]] of Object.entries(GOLD_BOUNDS)) {
    const row = metals.get(name)
    if (!row) return false
    const sell = numberValue(row.sell_price)
    if (sell === null || sell < lower || sell > upper) return false
    const high = numberValue(row.high_price)
    const low = numberValue(row.low_price)
    if (high !== null && (high < lower || high > upper)) return false
    if (low !== null && (low < lower || low > upper)) return false
    if (high !== null && low !== null && low > high) return false
  }
  return true
}

const FX = [
  ['USD', '美元', 1],
  ['EUR', '欧元', 1],
  ['GBP', '英镑', 1],
  ['JPY', '日元', 100],
  ['HKD', '港币', 1],
] as const

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null
}

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function numberValue(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[,%]/g, '').trim())
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

async function fetchSixty(
  path: string,
  bases: string[] = SIXTY_BASES,
  validate?: (data: UnknownRecord) => boolean,
): Promise<UnknownRecord> {
  let lastError: unknown = new Error('接口不可用')
  for (const base of bases) {
    try {
      const payload = await fetchJson(
        `${base}/v2/${path}${path.includes('?') ? '&' : '?'}encoding=json`,
      )
      if (
        isRecord(payload) &&
        payload.code === 200 &&
        isRecord(payload.data) &&
        (!validate || validate(payload.data))
      ) {
        return payload.data
      }
      throw new Error('接口返回格式不正确')
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

function currentMap<T extends { name: string }>(
  items: T[] | undefined,
): Map<string, T> {
  return new Map((items ?? []).map((item) => [item.name, item]))
}

export interface MarketSnapshot {
  gold?: GoldData
  silver?: MetalQuoteData
  copper?: MetalQuoteData
  oil?: OilData
  exchange?: ExchangeData
}

export interface MarketCacheEntry {
  market: MarketSnapshot
  sources: Partial<Record<MarketTabKey, string>>
  refreshedAt: Partial<Record<MarketTabKey, string>>
}

const marketCache = new Map<string, MarketCacheEntry>()

export function readMarketCache(date: string): MarketCacheEntry | undefined {
  return marketCache.get(date)
}

export function writeMarketCache(date: string, entry: MarketCacheEntry): void {
  marketCache.set(date, entry)
}

function changeFromCurrent(
  currentPrice: number | null,
  currentChange: number | undefined,
  newPrice: number | null,
): { change?: number; changePct?: number } {
  if (
    currentPrice === null ||
    typeof currentChange !== 'number' ||
    !Number.isFinite(currentChange) ||
    newPrice === null
  ) {
    return {}
  }
  const previous = currentPrice - currentChange
  if (!(previous > 0)) return {}
  const change = newPrice - previous
  return {
    change: Number(change.toFixed(2)),
    changePct: Number((change / previous * 100).toFixed(2)),
  }
}

export async function fetchLiveGold(
  current?: GoldData,
): Promise<LiveMarketResult<GoldData>> {
  const data = await fetchSixty('gold-price', GOLD_BASES, isValidGoldData)
  const currentMetals = currentMap(current?.metals)
  const metals: GoldMetal[] = []
  for (const row of Array.isArray(data.metals) ? data.metals : []) {
    if (!isRecord(row)) continue
    const name = text(row.name)
    if (!name) continue
    const previous = currentMetals.get(name)
    const newSell = numberValue(row.sell_price)
    const change = changeFromCurrent(
      previous ? numberValue(previous.sellPrice) : null,
      previous?.change,
      newSell,
    )
    metals.push({
      name,
      sellPrice: text(row.sell_price),
      todayPrice: text(row.today_price),
      highPrice: text(row.high_price),
      lowPrice: text(row.low_price),
      unit: text(row.unit),
      updated: text(row.updated),
      ...(change.change !== undefined
        ? { change: change.change }
        : previous?.change !== undefined
          ? { change: previous.change }
          : {}),
      ...(change.changePct !== undefined
        ? { changePct: change.changePct }
        : previous?.changePct !== undefined
          ? { changePct: previous.changePct }
          : {}),
    })
  }
  if (metals.length === 0) throw new Error('金价没有可用条目')

  const stores: GoldStore[] = []
  for (const row of Array.isArray(data.stores) ? data.stores : []) {
    if (!isRecord(row)) continue
    const brand = text(row.brand)
    if (!brand) continue
    stores.push({
      brand,
      product: text(row.product),
      price: text(row.price),
      unit: text(row.unit),
    })
  }
  const banks: GoldBank[] = []
  for (const row of Array.isArray(data.banks) ? data.banks : []) {
    if (!isRecord(row)) continue
    const bank = text(row.bank)
    if (!bank) continue
    banks.push({
      bank,
      product: text(row.product),
      price: text(row.price),
      unit: text(row.unit),
    })
  }
  const recycle: GoldRecycle[] = []
  for (const row of Array.isArray(data.recycle) ? data.recycle : []) {
    if (!isRecord(row)) continue
    const type = text(row.type)
    if (!type) continue
    recycle.push({
      type,
      price: text(row.price),
      purity: text(row.purity),
      unit: text(row.unit),
    })
  }

  return {
    data: { date: text(data.date), metals, stores, banks, recycle },
    source: '60s',
  }
}

export async function fetchLiveSilver(
  current?: MetalQuoteData,
): Promise<LiveMarketResult<MetalQuoteData>> {
  const [goldResult, xagResult, exchangeResult] = await Promise.allSettled([
    fetchSixty('gold-price', GOLD_BASES, isValidGoldData),
    fetchJson('https://api.gold-api.com/price/XAG'),
    fetchSixty('exchange-rate'),
  ])

  const currentItems = currentMap(current?.items)
  let xagPrice: number | null = null
  if (
    xagResult.status === 'fulfilled' &&
    isRecord(xagResult.value)
  ) {
    xagPrice = numberValue(xagResult.value.price)
  }

  let usdCny: number | null = null
  if (
    exchangeResult.status === 'fulfilled' &&
    Array.isArray(exchangeResult.value.rates)
  ) {
    const usd = exchangeResult.value.rates.find(
      (row) => isRecord(row) && text(row.currency) === 'USD',
    )
    const yuanPerUsd = isRecord(usd) ? numberValue(usd.rate) : null
    if (yuanPerUsd && yuanPerUsd > 0) usdCny = 1 / yuanPerUsd
  }

  let domesticFromSixty: string | null = null
  if (
    goldResult.status === 'fulfilled' &&
    Array.isArray(goldResult.value.metals)
  ) {
    const silver = goldResult.value.metals.find(
      (row) => isRecord(row) && text(row.name) === '白银价格',
    )
    if (isRecord(silver)) domesticFromSixty = text(silver.sell_price)
  }

  const currentDomestic = currentItems.get('国内银价')?.price
  const currentInternational = currentItems.get('国际银价')?.price
  const currentDomesticValue = numberValue(currentDomestic)
  const currentInternationalValue = numberValue(currentInternational)
  let domesticPrice = ''
  if (
    xagPrice !== null &&
    currentDomesticValue !== null &&
    currentInternationalValue &&
    currentInternationalValue > 0
  ) {
    domesticPrice = (
      currentDomesticValue * (xagPrice / currentInternationalValue)
    ).toFixed(2)
  } else if (xagPrice && usdCny) {
    domesticPrice = (xagPrice * usdCny / 31.1035).toFixed(2)
  } else {
    domesticPrice = domesticFromSixty ?? currentDomestic ?? ''
  }
  const internationalPrice =
    xagPrice !== null
      ? xagPrice.toFixed(2)
      : currentInternational ?? ''

  if (!domesticPrice && !internationalPrice) {
    throw new Error('银价没有可用数据')
  }

  const items: MetalQuoteItem[] = []
  const domesticPrevious = currentItems.get('国内银价')
  if (domesticPrice) {
    const change = changeFromCurrent(
      numberValue(domesticPrevious?.price),
      domesticPrevious?.change,
      numberValue(domesticPrice),
    )
    items.push({
      name: '国内银价',
      price: domesticPrice,
      unit: '元/克',
      ...(change.change !== undefined
        ? { change: change.change }
        : domesticPrevious?.change !== undefined
          ? { change: domesticPrevious.change }
          : {}),
      ...(change.changePct !== undefined
        ? { changePct: change.changePct }
        : domesticPrevious?.changePct !== undefined
          ? { changePct: domesticPrevious.changePct }
          : {}),
    })
  }
  const internationalPrevious = currentItems.get('国际银价')
  if (internationalPrice) {
    const change = changeFromCurrent(
      numberValue(internationalPrevious?.price),
      internationalPrevious?.change,
      numberValue(internationalPrice),
    )
    items.push({
      name: '国际银价',
      price: internationalPrice,
      unit: '美元/盎司',
      ...(change.change !== undefined
        ? { change: change.change }
        : internationalPrevious?.change !== undefined
          ? { change: internationalPrevious.change }
          : {}),
      ...(change.changePct !== undefined
        ? { changePct: change.changePct }
        : internationalPrevious?.changePct !== undefined
          ? { changePct: internationalPrevious.changePct }
          : {}),
    })
  }

  return {
    data: {
      date: todayInShanghai(),
      items,
    },
    source: xagPrice !== null ? 'Gold API / 金价网' : '60s',
  }
}

interface CcmnCopperQuote {
  price: number
  change: number | null
  unit: string
}

function fetchCcmnCopper(): Promise<CcmnCopperQuote | null> {
  return new Promise((resolve, reject) => {
    const callback = `__turtle_ccmn_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2)}`
    const script = document.createElement('script')
    let settled = false
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      delete (window as unknown as Record<string, unknown>)[callback]
      script.remove()
      fn()
    }
    const timer = window.setTimeout(
      () => finish(() => reject(new Error('长江有色请求超时'))),
      15000,
    )
    ;(window as unknown as Record<string, unknown>)[callback] = (
      payload: unknown,
    ) => {
      finish(() => {
        if (!isRecord(payload) || payload.success !== true) {
          reject(new Error('长江有色返回格式不正确'))
          return
        }
        const body = isRecord(payload.body) ? payload.body : {}
        const rows = Array.isArray(body.priceList) ? body.priceList : []
        const row = rows.find(
          (item) => isRecord(item) && text(item.productSortName) === '1#铜',
        )
        if (!isRecord(row)) {
          reject(new Error('长江有色没有 1#铜'))
          return
        }
        const price = numberValue(row.avgPrice)
        if (price === null) {
          reject(new Error('长江有色铜价为空'))
          return
        }
        resolve({
          price,
          change: numberValue(row.highsLowsAmount),
          unit: text(row.unit) || '元/吨',
        })
      })
    }
    script.onerror = () => finish(() => reject(new Error('长江有色请求失败')))
    script.src =
      'https://m.ccmn.cn/mhangqing/getCorpStmarketPriceList' +
      `?marketVmid=40288092327140f601327141c0560001&callback=${callback}`
    document.head.appendChild(script)
  })
}

export async function fetchLiveCopper(
  current?: MetalQuoteData,
): Promise<LiveMarketResult<MetalQuoteData>> {
  const [hgResult, ccmnResult] = await Promise.allSettled([
    fetchJson('https://api.gold-api.com/price/HG'),
    fetchCcmnCopper(),
  ])
  if (hgResult.status === 'rejected' && ccmnResult.status === 'rejected') {
    throw new Error('铜价刷新失败')
  }

  const items: MetalQuoteItem[] = [...(current?.items ?? [])]
  let domesticRefreshed = false
  let comexRefreshed = false

  if (ccmnResult.status === 'fulfilled' && ccmnResult.value) {
    const quote = ccmnResult.value
    const previous = items.find((item) => item.name.includes('长江'))
    const next: MetalQuoteItem = {
      name: '长江现货 1#铜',
      price: quote.price.toFixed(0),
      unit: quote.unit,
      ...(previous?.change !== undefined ? { change: previous.change } : {}),
      ...(previous?.changePct !== undefined
        ? { changePct: previous.changePct }
        : {}),
    }
    if (quote.change !== null) {
      next.change = quote.change
      const basePrice = quote.price - quote.change
      if (basePrice > 0) {
        next.changePct = Number((quote.change / basePrice * 100).toFixed(2))
      }
    }
    const index = items.findIndex((item) => item.name.includes('长江'))
    if (index >= 0) items[index] = next
    else items.unshift(next)
    domesticRefreshed = true
  }

  if (hgResult.status === 'fulfilled' && isRecord(hgResult.value)) {
    const price = numberValue(hgResult.value.price)
    if (price !== null) {
      const previous = items.find((item) => item.name.includes('COMEX'))
      const change = changeFromCurrent(
        numberValue(previous?.price),
        previous?.change,
        price,
      )
      const comex: MetalQuoteItem = {
        name: 'COMEX 铜',
        price: price.toFixed(3),
        unit: '美元/磅',
        ...(change.change !== undefined
          ? { change: change.change }
          : previous?.change !== undefined
            ? { change: previous.change }
            : {}),
        ...(change.changePct !== undefined
          ? { changePct: change.changePct }
          : previous?.changePct !== undefined
            ? { changePct: previous.changePct }
            : {}),
      }
      const index = items.findIndex((item) => item.name.includes('COMEX'))
      if (index >= 0) items[index] = comex
      else items.push(comex)
      comexRefreshed = true
    }
  }

  if (!domesticRefreshed && !comexRefreshed) {
    throw new Error('铜价没有可用数据')
  }

  const sources: string[] = []
  if (items.some((item) => item.name.includes('长江'))) sources.push('长江有色')
  if (items.some((item) => item.name.includes('COMEX'))) sources.push('Gold API')

  return {
    data: {
      date: todayInShanghai(),
      items,
    },
    source: sources.join(' / ') || 'Gold API',
  }
}


export async function fetchLiveOil(
  current?: OilData,
): Promise<LiveMarketResult<OilData>> {
  const data = await fetchSixty('fuel-price?region=%E9%99%95%E8%A5%BF')
  if (!Array.isArray(data.items)) throw new Error('油价返回格式不正确')
  const currentItems = currentMap(current?.items)
  const items: OilItem[] = []
  for (const row of data.items) {
    if (!isRecord(row)) continue
    const name = text(row.name)
    const price = numberValue(row.price)
    if (!name || price === null) continue
    const previous = currentItems.get(name)
    const change = changeFromCurrent(previous?.price ?? null, previous?.change, price)
    items.push({
      name,
      price,
      unit: '元/升',
      ...(change.change !== undefined
        ? { change: change.change }
        : previous?.change !== undefined
          ? { change: previous.change }
          : {}),
      ...(change.changePct !== undefined
        ? { changePct: change.changePct }
        : previous?.changePct !== undefined
          ? { changePct: previous.changePct }
          : {}),
    })
  }
  if (items.length === 0) throw new Error('油价没有可用条目')

  const trend = isRecord(data.trend) ? data.trend : {}
  return {
    data: {
      region: text(data.region) === '陕西' ? '陕西省' : text(data.region) || '陕西省',
      updated: text(data.updated),
      link: typeof data.link === 'string' ? data.link : current?.link ?? null,
      nextAdjustment: text(trend.next_adjustment_date) || current?.nextAdjustment,
      trend: text(trend.description) || current?.trend,
      items,
    },
    source: '60s',
  }
}

export async function fetchLiveExchange(): Promise<
  LiveMarketResult<ExchangeData>
> {
  const data = await fetchSixty('exchange-rate')
  if (!Array.isArray(data.rates)) throw new Error('汇率返回格式不正确')
  const rates = new Map<string, number>()
  for (const row of data.rates) {
    if (!isRecord(row)) continue
    const currency = text(row.currency)
    const rate = numberValue(row.rate)
    if (currency && rate) rates.set(currency, rate)
  }

  let previous = new Map<string, number>()
  let previousBaseDate: string | null = null
  try {
    const currencies = FX.map(([currency]) => currency).join(',')
    const payload = await fetchJson(
      `https://api.frankfurter.dev/v1/latest?base=CNY&symbols=${currencies}`,
    )
    if (isRecord(payload)) {
      previousBaseDate = text(payload.date) || null
      if (isRecord(payload.rates)) {
        previous = new Map(
          Object.entries(payload.rates)
            .map(([currency, rate]) => [currency, numberValue(rate)] as const)
            .filter((entry): entry is readonly [string, number] => entry[1] !== null),
        )
      }
    }
  } catch {
    // Previous-day rates are optional; current rates still refresh.
  }

  const items: ExchangeItem[] = []
  for (const [currency, label, multiplier] of FX) {
    const rate = rates.get(currency)
    if (!rate) continue
    const converted = (1 / rate) * multiplier
    const item: ExchangeItem = {
      currency,
      label,
      rate: Number(converted.toFixed(6)),
      multiplier,
      unit: '元',
    }
    const previousRate = previous.get(currency)
    if (previousRate) {
      const previousConverted = (1 / previousRate) * multiplier
      item.change = Number((converted - previousConverted).toFixed(6))
      item.changePct = Number(
        ((converted - previousConverted) / previousConverted * 100).toFixed(2),
      )
    }
    items.push(item)
  }
  if (items.length === 0) throw new Error('汇率没有可用条目')

  return {
    data: {
      base: text(data.base_code) || 'CNY',
      updated: text(data.updated),
      previousDate: previousBaseDate,
      items,
    },
    source: '60s / Frankfurter',
  }
}
