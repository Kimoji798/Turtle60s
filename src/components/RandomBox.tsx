import { useEffect, useMemo, useState } from 'react'
import {
  LIGHT_CATEGORIES,
  type LightCategoryKey,
  type LightItem,
  type LightPools,
} from '../lib/light'
import { ArrowUpRightIcon, RefreshIcon } from './Icons'

interface RandomBoxProps {
  pools: LightPools | null
  loading: boolean
  error?: string
}

function LightCard({ item }: { item: LightItem }) {
  return (
    <div className="light-card" aria-live="polite">
      <div className="light-card-head">
        <h3 className="light-card-title">{item.title}</h3>
      </div>

      {item.swatches && item.swatches.length > 0 ? (
        <div className="light-swatches" aria-label="颜色预览">
          {item.swatches.map((swatch) => (
            <div className="light-swatch-row" key={`${swatch.hex}-${swatch.name}`}>
              <span
                className="light-swatch"
                style={{ backgroundColor: swatch.hex }}
                aria-hidden="true"
              />
              <span>
                {swatch.name} · {swatch.hex}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {item.body ? <p className="light-card-body">{item.body}</p> : null}

      {item.image ? (
        <div className="light-image-wrap">
          <img
            className="light-image"
            src={item.image}
            alt={item.title}
            loading="lazy"
            onError={(event) => {
              const wrapper = event.currentTarget.parentElement
              if (wrapper) wrapper.style.display = 'none'
            }}
          />
        </div>
      ) : null}

      {item.audioUrl ? (
        <audio className="light-audio" controls preload="none" src={item.audioUrl}>
          你的浏览器不支持播放音频。
        </audio>
      ) : null}

      {item.extra ? <p className="light-card-extra">{item.extra}</p> : null}

      {item.meta ? <p className="light-card-meta">{item.meta}</p> : null}

      {item.link ? (
        <a
          className="light-card-link"
          href={item.link}
          target="_blank"
          rel="noreferrer noopener"
        >
          {item.linkLabel ?? '查看详情'}
          <ArrowUpRightIcon size={14} />
        </a>
      ) : null}
    </div>
  )
}

export function RandomBox({ pools, loading, error }: RandomBoxProps) {
  const groups = pools?.pools
  const available = useMemo(
    () =>
      LIGHT_CATEGORIES.filter(
        (category) => (groups?.[category.key]?.length ?? 0) > 0,
      ),
    [groups],
  )
  const [active, setActive] = useState<LightCategoryKey>('dad-joke')
  const [positions, setPositions] = useState<
    Partial<Record<LightCategoryKey, number>>
  >({})

  useEffect(() => {
    if (
      available.length > 0 &&
      !available.some((category) => category.key === active)
    ) {
      setActive(available[0].key)
    }
  }, [active, available])

  const items = groups?.[active] ?? []
  const position = positions[active] ?? 0
  const current = items.length > 0 ? items[position % items.length] : null

  const cycle = () => {
    if (items.length < 2) return
    setPositions((previous) => ({
      ...previous,
      [active]: ((previous[active] ?? 0) + 1) % items.length,
    }))
  }

  return (
    <section className="panel random-panel" aria-labelledby="random-title">
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">DAILY / RANDOM</p>
          <h2 id="random-title" className="panel-title panel-title-dark">
            随机盒子
          </h2>
        </div>
        <button
          type="button"
          className="pill random-refresh"
          onClick={cycle}
          disabled={loading || items.length < 2}
        >
          <RefreshIcon size={15} />
          换一条
        </button>
      </header>

      {available.length > 0 ? (
        <div className="random-chips" role="tablist" aria-label="随机内容类别">
          {available.map((category) => (
            <button
              key={category.key}
              type="button"
              role="tab"
              aria-selected={active === category.key}
              className={`random-chip ${active === category.key ? 'random-chip-active' : ''}`}
              onClick={() => setActive(category.key)}
            >
              {category.label}
            </button>
          ))}
        </div>
      ) : null}

      {current ? (
        <LightCard item={current} />
      ) : loading ? (
        <div className="random-state">
          <span className="mini-spinner" aria-hidden="true" />
          正在准备今天的随机盒子…
        </div>
      ) : (
        <p className="empty-state">
          {error || '今天的随机盒子暂时没有拿到，晚点刷新看看。'}
        </p>
      )}

      <p className="random-foot">
        每天预抓一批，点「换一条」在当前类别里本地轮换，不会每次实时请求接口。
      </p>
    </section>
  )
}
