import { useCallback, useEffect, useRef, useState } from 'react'
import {
  LIGHT_CATEGORIES,
  fetchLightItem,
  getLiveErrorMessage,
  type LightCategoryKey,
  type LightItem,
} from '../lib/live'
import { ArrowUpRightIcon, RefreshIcon } from './Icons'

type LightMap = Partial<Record<LightCategoryKey, LightItem>>

const CACHE_KEY = 'turtle60s:light-cache'

function readCache(): LightMap {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as LightMap)
      : {}
  } catch {
    return {}
  }
}

function writeCache(items: LightMap): void {
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(items))
  } catch {
    // Session storage is optional; live requests still work without it.
  }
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

export function RandomBox() {
  const [active, setActive] = useState<LightCategoryKey>('dad-joke')
  const [items, setItems] = useState<LightMap>(readCache)
  const [loading, setLoading] = useState(() => !items['dad-joke'])
  const [error, setError] = useState('')
  const requestController = useRef<AbortController | null>(null)

  const load = useCallback(async (category: LightCategoryKey) => {
    requestController.current?.abort()
    const controller = new AbortController()
    requestController.current = controller
    setLoading(true)
    setError('')

    try {
      const item = await fetchLightItem(category, controller.signal)
      if (controller.signal.aborted) return

      setItems((previous) => {
        const next = { ...previous, [category]: item }
        writeCache(next)
        return next
      })
    } catch (requestError) {
      if (controller.signal.aborted) return
      setError(getLiveErrorMessage(requestError))
    } finally {
      if (requestController.current === controller) {
        requestController.current = null
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!items['dad-joke']) void load('dad-joke')
    return () => requestController.current?.abort()
    // Only kick off the default card when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selectCategory = (category: LightCategoryKey) => {
    if (loading || category === active) return
    setError('')
    setActive(category)
    if (!items[category]) void load(category)
  }

  const current = items[active]

  return (
    <section className="panel random-panel" aria-labelledby="random-title">
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">LIVE / RANDOM</p>
          <h2 id="random-title" className="panel-title panel-title-dark">
            随机盒子
          </h2>
        </div>
        <button
          type="button"
          className="pill random-refresh"
          onClick={() => void load(active)}
          disabled={loading}
        >
          <RefreshIcon
            className={loading ? 'is-spinning' : undefined}
            size={15}
          />
          {loading ? '正在换…' : '换一条'}
        </button>
      </header>

      <div className="random-chips" role="tablist" aria-label="随机内容类别">
        {LIGHT_CATEGORIES.map((category) => (
          <button
            key={category.key}
            type="button"
            role="tab"
            aria-selected={active === category.key}
            className={`random-chip ${active === category.key ? 'random-chip-active' : ''}`}
            onClick={() => selectCategory(category.key)}
            disabled={loading}
          >
            {category.label}
          </button>
        ))}
      </div>

      {current ? (
        <LightCard item={current} />
      ) : error ? null : (
        <div className="random-state">
          <span className="mini-spinner" aria-hidden="true" />
          正在抽一条…
        </div>
      )}

      {error ? (
        <div className="random-error" role="status">
          <span>{error}</span>
          <button
            type="button"
            className="text-button"
            onClick={() => void load(active)}
            disabled={loading}
          >
            再试一次
          </button>
        </div>
      ) : null}

      <p className="random-foot">
        点「换一条」会直接向 60s 公开接口请求；接口限流时会保留当前内容。
      </p>
    </section>
  )
}
