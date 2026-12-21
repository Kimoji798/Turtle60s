import { useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { ArrowUpRightIcon } from '../components/Icons'
import type {
  BingWallpaper,
  HistoryData,
  Hitokoto,
  Issue,
  WeatherCity,
} from '../types'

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
        lead="三地天气、历史上的今天、一张壁纸和一句话。"
      />
      <main>
        <WeatherPanel cities={issue.weather} />
        <HistoryPanel history={issue.history} />
        <BingPanel bing={issue.bing} />
        <QuotePanel hitokoto={issue.hitokoto} />
      </main>
    </>
  )
}
