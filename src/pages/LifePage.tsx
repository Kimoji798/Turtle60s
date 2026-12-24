import { useEffect, useRef, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { refreshTimeLabel } from '../lib/dates'
import type { LifeSection } from '../lib/routing'
import {
  fetchLiveCopper,
  fetchLiveExchange,
  fetchLiveGold,
  fetchLiveOil,
  fetchLiveSilver,
  readMarketCache,
  writeMarketCache,
} from '../lib/marketLive'
import type { MarketSnapshot } from '../lib/marketLive'
import { ArrowUpRightIcon, RefreshIcon } from '../components/Icons'
import type {
  BingWallpaper,
  ExchangeData,
  ExchangeItem,
  GoldData,
  HistoryData,
  Hitokoto,
  Issue,
  MetalQuoteData,
  OilData,
  WeatherCity,
} from '../types'

type DeltaTone = 'up' | 'down' | 'flat'

function deltaInfo(
  value?: number,
  pct?: number,
  digits = 2,
): { text: string; tone: DeltaTone; symbol: string } | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const sign = value > 0 ? '+' : ''
  const pctText =
    typeof pct === 'number' && Number.isFinite(pct)
      ? ` (${pct > 0 ? '+' : ''}${pct.toFixed(2)}%)`
      : ''
  const tone: DeltaTone = value > 0 ? 'up' : value < 0 ? 'down' : 'flat'
  return {
    text: `${sign}${value.toFixed(digits)}${pctText}`,
    tone,
    symbol: tone === 'up' ? '▲' : tone === 'down' ? '▼' : '—',
  }
}

function valueTone(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return ''
  return value > 0 ? 'life-value-up' : value < 0 ? 'life-value-down' : ''
}

function Delta({
  value,
  pct,
  digits = 2,
  className,
}: {
  value?: number
  pct?: number
  digits?: number
  className?: string
}) {
  const delta = deltaInfo(value, pct, digits)
  if (!delta) return null
  return (
    <span
      className={`life-delta life-delta-${delta.tone}${
        className ? ` ${className}` : ''
      }`}
    >
      <span className="life-delta-symbol" aria-hidden="true">
        {delta.symbol}
      </span>{' '}
      {delta.text}
    </span>
  )
}

function WeatherPanel({ cities }: { cities?: WeatherCity[] }) {
  const [showForecast, setShowForecast] = useState(false)
  const weather = cities ?? []
  const updated = weather
    .map((city) => city.updated)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1)
  const forecastDates = Array.from(
    new Set(
      weather.flatMap((city) => (city.forecast ?? []).map((day) => day.date)),
    ),
  ).sort()
  const weekdayFor = (date: string) =>
    weather
      .flatMap((city) => city.forecast ?? [])
      .find((day) => day.date === date)?.weekday ?? ''

  return (
    <section className="panel life-panel" aria-label="天气">
      {forecastDates.length > 0 ? (
        <header className="panel-head panel-head-tight weather-head">
          <div className="weather-actions">
            <button
              type="button"
              className="pill weather-toggle"
              aria-pressed={showForecast}
              onClick={() => setShowForecast((value) => !value)}
            >
              {showForecast ? '看当前' : `未来 ${forecastDates.length} 天`}
            </button>
          </div>
        </header>
      ) : null}

      {weather.length > 0 ? (
        <>
          {showForecast && forecastDates.length > 0 ? (
            <div className="weather-forecast">
              <div className="weather-forecast-head" aria-hidden="true">
                <span>日期</span>
                {weather.map((city) => (
                  <span key={city.name}>{city.name}</span>
                ))}
              </div>
              {forecastDates.map((date) => (
                <div className="weather-forecast-row" key={date}>
                  <span className="weather-forecast-date">
                    <strong>{date.slice(5).replace('-', '/')}</strong>
                    <small>{weekdayFor(date)}</small>
                  </span>
                  {weather.map((city) => {
                    const day = city.forecast?.find((item) => item.date === date)
                    return (
                      <span className="weather-forecast-cell" key={city.name}>
                        {day ? (
                          <>
                            <span className="weather-forecast-condition">
                              {day.condition}
                            </span>
                            <span className="weather-forecast-range">
                              {day.low}° / {day.high}°
                            </span>
                          </>
                        ) : (
                          <span className="weather-forecast-condition">—</span>
                        )}
                      </span>
                    )
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className="weather-list">
              {weather.map((city) => (
                <article className="weather-row" key={city.name}>
                  <div className="weather-row-top">
                    <div className="weather-city-wrap">
                      <div>
                        <h3 className="weather-city">{city.name}</h3>
                        <p className="weather-condition">{city.condition}</p>
                      </div>
                    </div>
                    <div className="weather-temp-wrap">
                      <strong className="weather-temp">{city.temperature}°</strong>
                      {typeof city.low === 'number' &&
                      typeof city.high === 'number' ? (
                        <span className="weather-range">
                          {city.low}° / {city.high}°
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="weather-meta">
                    {typeof city.humidity === 'number' ? (
                      <span>湿度 {city.humidity}%</span>
                    ) : null}
                    {city.windDirection || city.windPower ? (
                      <span>
                        {city.windDirection}
                        {city.windPower ? ` ${city.windPower}级` : ''}
                      </span>
                    ) : null}
                    {typeof city.aqi === 'number' ? (
                      <span>
                        AQI {city.aqi}
                        {city.airQuality ? ` · ${city.airQuality}` : ''}
                      </span>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
          <div className="panel-foot">
            {showForecast && forecastDates.length > 0 ? (
              <>
                <span>Open-Meteo · 未来预报</span>
                <span>{forecastDates[0]?.slice(5).replace('-', '/')} 起</span>
              </>
            ) : (
              <>
                <span>腾讯天气</span>
                {updated ? <span>更新 {updated}</span> : null}
              </>
            )}
          </div>
        </>
      ) : (
        <p className="empty-state">三地天气暂时没有拿到，晚点刷新看看。</p>
      )}
    </section>
  )
}

function HistoryPanel({ history }: { history?: HistoryData }) {
  const items = history?.items ?? []

  return (
    <section className="panel life-panel" aria-labelledby="history-title">
      <header className="panel-head panel-head-tight">
        <div>
          <h2 id="history-title" className="panel-title panel-title-dark">
            历史上的今天
          </h2>
        </div>
        {items.length > 0 ? (
          <span className="panel-count">{items.length} 条</span>
        ) : null}
      </header>

      {items.length > 0 ? (
        <>
          <div className="history-list">
            {items.map((item) => (
              <article className="history-row" key={`${item.year}-${item.title}`}>
                <span className="history-year">{item.year}</span>
                <div className="history-main">
                  {item.link ? (
                    <a
                      className="history-title"
                      href={item.link}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      {item.title}
                      <ArrowUpRightIcon size={13} />
                    </a>
                  ) : (
                    <span className="history-title">{item.title}</span>
                  )}
                  {item.description ? (
                    <p className="history-desc">{item.description}</p>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
          <div className="panel-foot">
            <span>百度百科</span>
            {history?.date ? <span>{history.date.replace('-', '月')}日</span> : null}
          </div>
        </>
      ) : (
        <p className="empty-state">历史上的今天暂时没有拿到，晚点刷新看看。</p>
      )}
    </section>
  )
}

function BingPanel({ bing }: { bing?: BingWallpaper }) {
  return (
    <section className="panel life-panel" aria-labelledby="bing-title">
      <header className="panel-head panel-head-tight">
        <div>
          <h2 id="bing-title" className="panel-title panel-title-dark">
            今日壁纸
          </h2>
        </div>
      </header>

      {bing?.cover ? (
        <>
          <a
            className="bing-frame"
            href={bing.cover4k ?? bing.cover}
            target="_blank"
            rel="noreferrer noopener"
          >
            <img
              className="bing-image"
              src={bing.cover}
              alt={bing.title}
              loading="lazy"
              onError={(event) => {
                const frame = event.currentTarget.closest('.bing-frame')
                if (frame instanceof HTMLElement) frame.style.display = 'none'
              }}
            />
          </a>
          <div className="bing-caption">
            <h3 className="bing-title">{bing.title}</h3>
            {bing.copyright ? (
              <p className="bing-copyright">{bing.copyright}</p>
            ) : null}
            <a
              className="light-card-link"
              href={bing.cover4k ?? bing.cover}
              target="_blank"
              rel="noreferrer noopener"
            >
              查看 4K 原图
              <ArrowUpRightIcon size={14} />
            </a>
          </div>
        </>
      ) : (
        <p className="empty-state">今天的必应壁纸暂时没有拿到，晚点刷新看看。</p>
      )}
    </section>
  )
}

function goldLabel(name: string): string {
  return name
    .replace('(现货黄金)', '')
    .replace('(美国)', '')
    .replace('黄金_', '黄金 ')
}

function goldMetalsFor(gold?: GoldData) {
  const seen = new Set<string>()
  return (gold?.metals ?? []).filter((metal) => {
    if (!metal.name.includes('金') || metal.name === '黄金价格') return false
    if (seen.has(metal.name)) return false
    seen.add(metal.name)
    return true
  })
}

function GoldContent({ gold }: { gold?: GoldData }) {
  const metals = gold?.metals ?? []
  const goldMetals = goldMetalsFor(gold)
  const primary =
    goldMetals.find((metal) => metal.name === '今日金价') ?? goldMetals[0]
  const others = goldMetals
    .filter((metal) => metal !== primary)
    .slice(0, 4)
  const details = gold
    ? [
        {
          title: '品牌金店',
          rows: gold.stores.map((item) => ({
            name: item.brand,
            price: item.price,
            unit: item.unit,
          })),
        },
        {
          title: '银行金条',
          rows: gold.banks.map((item) => ({
            name: item.bank,
            price: item.price,
            unit: item.unit,
          })),
        },
        {
          title: '黄金回收',
          rows: gold.recycle.map((item) => ({
            name: item.type,
            price: item.price,
            unit: item.unit,
          })),
        },
      ].filter((section) => section.rows.length > 0)
    : []
  const updated =
    metals
      .map((metal) => metal.updated)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? gold?.date

  return primary ? (
    <>
      <div className="gold-hero">
        <div>
          <span className="gold-hero-label">{goldLabel(primary.name)}</span>
          <strong className={`gold-hero-price ${valueTone(primary.change)}`}>
            {primary.sellPrice}
          </strong>
          <span className="gold-hero-unit">{primary.unit}</span>
          <Delta
            value={primary.change}
            pct={primary.changePct}
            className="gold-hero-delta"
          />
        </div>
        {primary.highPrice || primary.lowPrice ? (
          <p className={`gold-hero-range ${valueTone(primary.change)}`}>
            {primary.lowPrice ? `低 ${primary.lowPrice}` : null}
            {primary.lowPrice && primary.highPrice ? ' · ' : null}
            {primary.highPrice ? `高 ${primary.highPrice}` : null}
          </p>
        ) : null}
      </div>

      {others.length > 0 ? (
        <div className="gold-grid">
          {others.map((metal) => (
            <div className="gold-cell" key={metal.name}>
              <span>{goldLabel(metal.name)}</span>
              <strong className={valueTone(metal.change)}>{metal.sellPrice}</strong>
              <small>{metal.unit}</small>
              <Delta value={metal.change} pct={metal.changePct} />
            </div>
          ))}
        </div>
      ) : null}

      {details.length > 0 ? (
        <details className="gold-more">
          <summary>查看更多金价</summary>
          {details.map((section) => (
            <div className="gold-detail" key={section.title}>
              <h3>{section.title}</h3>
              <div className="gold-detail-grid">
                {section.rows.map((row, index) => (
                  <div
                    className="gold-detail-row"
                    key={`${section.title}-${index}`}
                  >
                    <span>{row.name}</span>
                    <strong className={valueTone(primary.change)}>
                      {row.price}
                    </strong>
                    <small>{row.unit}</small>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </details>
      ) : null}

      <div className="panel-foot">
        <span>金价网 · 60s</span>
        {updated ? <span>更新 {updated}</span> : null}
      </div>
    </>
  ) : (
    <p className="empty-state">金价暂时没有拿到，晚点刷新看看。</p>
  )
}

function MetalQuotesContent({
  data,
  source,
  emptyText,
}: {
  data?: MetalQuoteData
  source: string
  emptyText: string
}) {
  const items = data?.items ?? []
  const updated = data?.updated ?? data?.date
  return items.length > 0 ? (
    <>
      <div className="metal-list">
        {items.map((item) => (
          <div className="metal-row" key={item.name}>
            <span className="metal-name">{item.name}</span>
            <span className="metal-price">
              <strong className={valueTone(item.change)}>{item.price}</strong>
              <small>{item.unit}</small>
            </span>
            <Delta value={item.change} pct={item.changePct} />
          </div>
        ))}
      </div>
      <div className="panel-foot">
        <span>{source}</span>
        {updated ? <span>更新 {updated}</span> : null}
      </div>
    </>
  ) : (
    <p className="empty-state">{emptyText}</p>
  )
}

function OilContent({ oil }: { oil?: OilData }) {
  const items = oil?.items ?? []
  return items.length > 0 ? (
    <>
      <div className="oil-list">
        {items.map((item) => (
          <div className="oil-row" key={item.name}>
            <span className="oil-name">{item.name.replace('#', '号')}</span>
            <span className="oil-price">
              <strong className={valueTone(item.change)}>
                {item.price.toFixed(2)}
              </strong>
              <small>{item.unit}</small>
            </span>
            <Delta value={item.change} pct={item.changePct} />
          </div>
        ))}
      </div>
      {oil?.trend ? <p className="oil-trend">{oil.trend}</p> : null}
      <div className="panel-foot">
        <span>{oil?.region ?? '陕西省'}油价 · 60s</span>
        {oil?.updated ? <span>更新 {oil.updated}</span> : null}
      </div>
    </>
  ) : (
    <p className="empty-state">陕西油价暂时没有拿到，晚点刷新看看。</p>
  )
}

function exchangeRateLabel(item: ExchangeItem): string {
  return `${item.multiplier === 100 ? '100 ' : ''}${item.label}`
}

function ExchangeContent({ exchange }: { exchange?: ExchangeData }) {
  const items = exchange?.items ?? []
  return items.length > 0 ? (
    <>
      <div className="exchange-list">
        {items.map((item) => (
          <div className="exchange-row" key={item.currency}>
            <span className="exchange-name">{exchangeRateLabel(item)}</span>
            <span className="exchange-rate">
              <strong className={valueTone(item.change)}>
                {item.rate.toFixed(4)}
              </strong>
              <small>{item.unit}</small>
            </span>
            <Delta
              value={item.change}
              pct={item.changePct}
              digits={4}
            />
          </div>
        ))}
      </div>
      <div className="panel-foot">
        <span>人民币汇率 · 60s</span>
        {exchange?.updated ? <span>更新 {exchange.updated}</span> : null}
      </div>
    </>
  ) : (
    <p className="empty-state">汇率暂时没有拿到，晚点刷新看看。</p>
  )
}

type MarketTab = 'gold' | 'silver' | 'copper' | 'oil' | 'exchange'

const MARKET_TABS: Array<{ key: MarketTab; label: string }> = [
  { key: 'gold', label: '金价' },
  { key: 'silver', label: '银价' },
  { key: 'copper', label: '铜价' },
  { key: 'oil', label: '油价' },
  { key: 'exchange', label: '汇率' },
]

function MarketChannel({
  gold,
  silver,
  copper,
  oil,
  exchange,
  date,
  live = true,
}: {
  gold?: GoldData
  silver?: MetalQuoteData
  copper?: MetalQuoteData
  oil?: OilData
  exchange?: ExchangeData
  date: string
  live?: boolean
}) {
  const [active, setActive] = useState<MarketTab>('gold')
  const [market, setMarket] = useState<MarketSnapshot>(() => {
    const cached = readMarketCache(date)
    return cached?.market ?? { gold, silver, copper, oil, exchange }
  })
  const [sources, setSources] = useState<Partial<Record<MarketTab, string>>>(
    () => readMarketCache(date)?.sources ?? {},
  )
  const [refreshedAt, setRefreshedAt] = useState<
    Partial<Record<MarketTab, string>>
  >(() => readMarketCache(date)?.refreshedAt ?? {})
  const [errors, setErrors] = useState<Partial<Record<MarketTab, boolean>>>({})
  const [refreshing, setRefreshing] = useState(false)
  const refreshRef = useRef<() => Promise<void>>(async () => {})

  useEffect(() => {
    const cached = readMarketCache(date)
    setMarket(cached?.market ?? { gold, silver, copper, oil, exchange })
    setSources(cached?.sources ?? {})
    setRefreshedAt(cached?.refreshedAt ?? {})
    setErrors({})
  }, [date, gold, silver, copper, oil, exchange])

  const activeLabel =
    MARKET_TABS.find((tab) => tab.key === active)?.label ?? '行情'
  const meta = refreshing
    ? '正在刷新…'
    : errors[active]
      ? '刷新失败，仍显示上次数据'
      : refreshedAt[active]
        ? `最近刷新 ${refreshTimeLabel(refreshedAt[active])}`
        : ''

  const refresh = async () => {
    if (!live || refreshing) return
    setRefreshing(true)
    setErrors((previous) => ({ ...previous, [active]: false }))
    try {
      let nextMarket: MarketSnapshot = market
      let nextSource = sources[active]
      if (active === 'gold') {
        const result = await fetchLiveGold(market.gold)
        nextMarket = { ...market, gold: result.data }
        nextSource = result.source ?? nextSource
      } else if (active === 'silver') {
        const result = await fetchLiveSilver(market.silver)
        nextMarket = { ...market, silver: result.data }
        nextSource = result.source ?? nextSource
      } else if (active === 'copper') {
        const result = await fetchLiveCopper(market.copper)
        nextMarket = { ...market, copper: result.data }
        nextSource = result.source ?? nextSource
      } else if (active === 'oil') {
        const result = await fetchLiveOil(market.oil)
        nextMarket = { ...market, oil: result.data }
        nextSource = result.source ?? nextSource
      } else {
        const result = await fetchLiveExchange()
        nextMarket = { ...market, exchange: result.data }
        nextSource = result.source ?? nextSource
      }
      const nextSources = nextSource
        ? { ...sources, [active]: nextSource }
        : sources
      const nextRefreshed = {
        ...refreshedAt,
        [active]: new Date().toISOString(),
      }
      setMarket(nextMarket)
      setSources(nextSources)
      setRefreshedAt(nextRefreshed)
      writeMarketCache(date, {
        market: nextMarket,
        sources: nextSources,
        refreshedAt: nextRefreshed,
      })
    } catch {
      setErrors((previous) => ({ ...previous, [active]: true }))
    } finally {
      setRefreshing(false)
    }
  }
  refreshRef.current = refresh

  useEffect(() => {
    if (!live) return
    const run = () => {
      if (document.visibilityState === 'visible') {
        void refreshRef.current()
      }
    }
    const timer = window.setInterval(run, 5 * 60 * 1000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshRef.current()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [live])

  useEffect(() => {
    if (live) void refreshRef.current()
  }, [date, live])

  return (
    <>
      <div className="page-tabs life-market-tabs" role="tablist" aria-label="行情类别">
        {MARKET_TABS.map((tab) => {
          const isActive = tab.key === active
          return (
            <button
              key={tab.key}
              id={`market-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`market-panel-${tab.key}`}
              className={`page-tab ${isActive ? 'page-tab-active' : ''}`}
              onClick={() => setActive(tab.key)}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <section
        id={`market-panel-${active}`}
        className="panel life-panel market-panel"
        role="tabpanel"
        aria-labelledby={`market-tab-${active}`}
      >
        <div className="market-toolbar">
          {live ? (
            <>
              <span className="market-refresh-meta" aria-live="polite">
                {meta}
              </span>
              <button
                type="button"
                className="pill live-refresh"
                onClick={() => void refresh()}
                disabled={refreshing}
                aria-label={`刷新${activeLabel}`}
              >
                <RefreshIcon
                  className={refreshing ? 'is-spinning' : undefined}
                  size={14}
                />
                刷新
              </button>
            </>
          ) : (
            <span className="market-refresh-meta">往期数据</span>
          )}
        </div>
        <div className="market-content">
          {active === 'gold' ? <GoldContent gold={market.gold} /> : null}
          {active === 'silver' ? (
            <MetalQuotesContent
              data={market.silver}
              source={sources.silver ?? '金价网'}
              emptyText="银价暂时没有拿到，晚点刷新看看。"
            />
          ) : null}
          {active === 'copper' ? (
            <MetalQuotesContent
              data={market.copper}
              source={
                sources.copper ??
                (market.copper?.items.some((item) => item.name.includes('COMEX'))
                  ? '长江有色 / Yahoo'
                  : '长江有色')
              }
              emptyText="铜价暂时没有拿到，晚点刷新看看。"
            />
          ) : null}
          {active === 'oil' ? <OilContent oil={market.oil} /> : null}
          {active === 'exchange' ? (
            <ExchangeContent exchange={market.exchange} />
          ) : null}
        </div>
      </section>
    </>
  )
}

function QuotePanel({ hitokoto }: { hitokoto?: Hitokoto }) {
  return (
    <section className="panel quote-panel" aria-labelledby="quote-title">
      <header className="panel-head panel-head-tight">
        <div>
          <h2 id="quote-title" className="panel-title panel-title-dark">
            每日一言
          </h2>
        </div>
      </header>

      {hitokoto?.text ? (
        <>
          <blockquote className="quote-block">
            <span className="quote-mark" aria-hidden="true">
              “
            </span>
            <p>{hitokoto.text}</p>
          </blockquote>
          <p className="quote-source">60s · 一言</p>
        </>
      ) : (
        <p className="empty-state">每日一言暂时没有拿到，晚点刷新看看。</p>
      )}
    </section>
  )
}

const LIFE_CHANNELS: Array<{ key: LifeSection; label: string }> = [
  { key: 'weather', label: '天气' },
  { key: 'history', label: '历史' },
  { key: 'market', label: '行情' },
  { key: 'other', label: '其他' },
]

export function LifePage({
  issue,
  section,
  archive = false,
}: {
  issue: Issue
  section: LifeSection
  archive?: boolean
}) {
  return (
    <>
      <PageHeader issue={issue} title="生活" />

      <nav className="page-tabs life-channel-tabs" aria-label="生活频道">
        {LIFE_CHANNELS.map((item) => {
          const isActive = item.key === section
          return (
            <a
              key={item.key}
              className={`page-tab ${isActive ? 'page-tab-active' : ''}`}
              href={`#/life/${item.key}`}
              aria-current={isActive ? 'page' : undefined}
            >
              {item.label}
            </a>
          )
        })}
      </nav>

      <main>
        {section === 'weather' ? (
          <>
            <WeatherPanel cities={issue.weather} />
            <QuotePanel hitokoto={issue.hitokoto} />
          </>
        ) : null}
        {section === 'history' ? <HistoryPanel history={issue.history} /> : null}
        {section === 'market' ? (
          <MarketChannel
            gold={issue.gold}
            silver={issue.silver}
            copper={issue.copper}
            oil={issue.oil}
            exchange={issue.exchange}
            date={issue.date}
            live={!archive}
          />
        ) : null}
        {section === 'other' ? <BingPanel bing={issue.bing} /> : null}
      </main>
    </>
  )
}
