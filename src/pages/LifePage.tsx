import { useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { ArrowUpRightIcon } from '../components/Icons'
import type {
  BingWallpaper,
  ExchangeData,
  ExchangeItem,
  GoldData,
  HistoryData,
  Hitokoto,
  Issue,
  OilData,
  WeatherCity,
} from '../types'

type DeltaTone = 'up' | 'down' | 'flat'

function deltaInfo(
  value?: number,
  pct?: number,
  digits = 2,
): { text: string; tone: DeltaTone } | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const sign = value > 0 ? '+' : ''
  const pctText =
    typeof pct === 'number' && Number.isFinite(pct)
      ? ` (${pct > 0 ? '+' : ''}${pct.toFixed(2)}%)`
      : ''
  return {
    text: `${sign}${value.toFixed(digits)}${pctText}`,
    tone: value > 0 ? 'up' : value < 0 ? 'down' : 'flat',
  }
}

function WeatherPanel({ cities }: { cities?: WeatherCity[] }) {
  const weather = cities ?? []
  const updated = weather
    .map((city) => city.updated)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1)

  return (
    <section className="panel life-panel" aria-labelledby="weather-title">
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">WEATHER / SANQIN</p>
          <h2 id="weather-title" className="panel-title panel-title-dark">
            三地天气
          </h2>
        </div>
        {weather.length > 0 ? (
          <span className="panel-count">{weather.length} 城</span>
        ) : null}
      </header>

      {weather.length > 0 ? (
        <>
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
          <div className="panel-foot">
            <span>腾讯天气</span>
            {updated ? <span>更新 {updated}</span> : null}
          </div>
        </>
      ) : (
        <p className="empty-state">三地天气暂时没有拿到，晚点刷新看看。</p>
      )}
    </section>
  )
}

function HistoryPanel({ history }: { history?: HistoryData }) {
  const [expanded, setExpanded] = useState(false)
  const items = history?.items ?? []
  const visibleItems = expanded ? items : items.slice(0, 6)
  const hiddenCount = items.length - visibleItems.length

  return (
    <section className="panel life-panel" aria-labelledby="history-title">
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">TODAY IN HISTORY</p>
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
            {visibleItems.map((item) => (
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
          {items.length > 6 ? (
            <button
              type="button"
              className="text-button history-toggle"
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? '收起' : `展开其余 ${hiddenCount} 条`}
            </button>
          ) : null}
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
          <p className="eyebrow">BING / DAILY WALLPAPER</p>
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

function GoldPanel({ gold }: { gold?: GoldData }) {
  const metals = gold?.metals ?? []
  const seen = new Set<string>()
  const goldMetals = metals.filter((metal) => {
    if (!metal.name.includes('金') || metal.name === '黄金价格') return false
    if (seen.has(metal.name)) return false
    seen.add(metal.name)
    return true
  })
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
  const primaryDelta = deltaInfo(primary?.change, primary?.changePct)

  return (
    <section className="panel life-panel gold-panel" aria-labelledby="gold-title">
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">GOLD / DAILY PRICE</p>
          <h2 id="gold-title" className="panel-title panel-title-dark">
            金价
          </h2>
        </div>
        {goldMetals.length > 0 ? (
          <span className="panel-count">{goldMetals.length} 项</span>
        ) : null}
      </header>

      {primary ? (
        <>
          <div className="gold-hero">
            <div>
              <span className="gold-hero-label">{goldLabel(primary.name)}</span>
              <strong className="gold-hero-price">{primary.sellPrice}</strong>
              <span className="gold-hero-unit">{primary.unit}</span>
              {primaryDelta ? (
                <span
                  className={`life-delta life-delta-${primaryDelta.tone} gold-hero-delta`}
                >
                  较昨日 {primaryDelta.text}
                </span>
              ) : null}
            </div>
            {primary.highPrice || primary.lowPrice ? (
              <p className="gold-hero-range">
                {primary.lowPrice ? `低 ${primary.lowPrice}` : null}
                {primary.lowPrice && primary.highPrice ? ' · ' : null}
                {primary.highPrice ? `高 ${primary.highPrice}` : null}
              </p>
            ) : null}
          </div>

          {others.length > 0 ? (
            <div className="gold-grid">
              {others.map((metal) => {
                const delta = deltaInfo(metal.change, metal.changePct)
                return (
                  <div className="gold-cell" key={metal.name}>
                    <span>{goldLabel(metal.name)}</span>
                    <strong>{metal.sellPrice}</strong>
                    <small>{metal.unit}</small>
                    {delta ? (
                      <span className={`life-delta life-delta-${delta.tone}`}>
                        较昨日 {delta.text}
                      </span>
                    ) : null}
                  </div>
                )
              })}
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
                        <strong>{row.price}</strong>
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
      )}
    </section>
  )
}

function OilPanel({ oil }: { oil?: OilData }) {
  const items = oil?.items ?? []
  return (
    <section className="panel life-panel oil-panel" aria-labelledby="oil-title">
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">FUEL / SHAANXI</p>
          <h2 id="oil-title" className="panel-title panel-title-dark">
            油价
          </h2>
        </div>
        {items.length > 0 ? (
          <span className="panel-count">{oil?.region ?? '陕西省'}</span>
        ) : null}
      </header>

      {items.length > 0 ? (
        <>
          <div className="oil-list">
            {items.map((item) => {
              const delta = deltaInfo(item.change, item.changePct)
              return (
                <div className="oil-row" key={item.name}>
                  <span className="oil-name">{item.name.replace('#', '号')}</span>
                  <span className="oil-price">
                    <strong>{item.price.toFixed(2)}</strong>
                    <small>{item.unit}</small>
                  </span>
                  {delta ? (
                    <span className={`life-delta life-delta-${delta.tone}`}>
                      较昨日 {delta.text}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
          {oil?.trend ? <p className="oil-trend">{oil.trend}</p> : null}
          <div className="panel-foot">
            <span>陕西油价 · 60s</span>
            {oil?.updated ? <span>更新 {oil.updated}</span> : null}
          </div>
        </>
      ) : (
        <p className="empty-state">陕西油价暂时没有拿到，晚点刷新看看。</p>
      )}
    </section>
  )
}

function exchangeRateLabel(item: ExchangeItem): string {
  return `${item.multiplier === 100 ? '100 ' : ''}${item.label}`
}

function ExchangePanel({ exchange }: { exchange?: ExchangeData }) {
  const items = exchange?.items ?? []
  return (
    <section
      className="panel life-panel exchange-panel"
      aria-labelledby="exchange-title"
    >
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">FX / CNY</p>
          <h2 id="exchange-title" className="panel-title panel-title-dark">
            汇率
          </h2>
        </div>
        {items.length > 0 ? (
          <span className="panel-count">{items.length} 种</span>
        ) : null}
      </header>

      {items.length > 0 ? (
        <>
          <div className="exchange-list">
            {items.map((item) => {
              const delta = deltaInfo(item.change, item.changePct, 4)
              return (
                <div className="exchange-row" key={item.currency}>
                  <span className="exchange-name">{exchangeRateLabel(item)}</span>
                  <span className="exchange-rate">
                    <strong>{item.rate.toFixed(4)}</strong>
                    <small>{item.unit}</small>
                  </span>
                  {delta ? (
                    <span className={`life-delta life-delta-${delta.tone}`}>
                      较昨日 {delta.text}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
          <div className="panel-foot">
            <span>人民币汇率 · 60s</span>
            {exchange?.updated ? <span>更新 {exchange.updated}</span> : null}
          </div>
        </>
      ) : (
        <p className="empty-state">汇率暂时没有拿到，晚点刷新看看。</p>
      )}
    </section>
  )
}

function QuotePanel({ hitokoto }: { hitokoto?: Hitokoto }) {
  return (
    <section className="panel quote-panel" aria-labelledby="quote-title">
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">DAILY QUOTE / ONE LINE</p>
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

export function LifePage({ issue }: { issue: Issue }) {
  return (
    <>
      <PageHeader
        issue={issue}
        title="生活"
      />
      <main>
        <WeatherPanel cities={issue.weather} />
        <HistoryPanel history={issue.history} />
        <GoldPanel gold={issue.gold} />
        <OilPanel oil={issue.oil} />
        <ExchangePanel exchange={issue.exchange} />
        <BingPanel bing={issue.bing} />
        <QuotePanel hitokoto={issue.hitokoto} />
      </main>
    </>
  )
}
