import { useEffect, useMemo, useRef, useState } from 'react'
import {
  LIGHT_CATEGORIES,
  type LightCategoryKey,
  type LightItem,
  type LightPools,
} from '../lib/light'
import { ArrowUpRightIcon, CopyIcon, RefreshIcon } from './Icons'
import { copyText } from '../lib/clipboard'

interface RandomBoxProps {
  pools: LightPools | null
  loading: boolean
  error?: string
}

type CopyState = 'idle' | 'done' | 'error'

function lightCopyText(item: LightItem): string {
  if (item.category === 'luck') {
    return [item.title, item.body].filter(Boolean).join('\n')
  }
  if (item.category === 'changya') {
    return item.title
  }
  if (item.category === 'color') {
    return [item.title, item.body].filter(Boolean).join(' ')
  }
  if (item.category === 'chemical') {
    return item.body.replace(/^分子式[：:]\s*/, '') || item.title
  }
  return item.body || item.title
}

interface LightCardProps {
  item: LightItem
  onCopy: () => void
  copyState: CopyState
}

function LightCard({ item, onCopy, copyState }: LightCardProps) {
  return (
    <div className="light-card" aria-live="polite">
      <div className="light-card-head">
        <h3 className="light-card-title">{item.title}</h3>
        <button
          type="button"
          className="pill light-copy"
          onClick={onCopy}
          aria-label="复制当前内容"
          title="复制当前内容"
        >
          <CopyIcon size={14} />
          {copyState === 'done'
            ? '已复制'
            : copyState === 'error'
              ? '复制失败'
              : '复制'}
        </button>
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
  const [batches, setBatches] = useState<
    Partial<Record<LightCategoryKey, number>>
  >({})
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const copyTimer = useRef<number | null>(null)

  useEffect(() => {
    setBatches({})
    setPositions({})
  }, [pools?.date])

  useEffect(() => {
    setCopyState('idle')
  }, [active, batches[active], positions[active]])

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) {
        window.clearTimeout(copyTimer.current)
      }
    }
  }, [])

  useEffect(() => {
    if (
      available.length > 0 &&
      !available.some((category) => category.key === active)
    ) {
      setActive(available[0].key)
    }
  }, [active, available])

  const activeCategory =
    LIGHT_CATEGORIES.find((category) => category.key === active) ??
    LIGHT_CATEGORIES[0]
  const batchSize = activeCategory.batchSize
  const items = groups?.[active] ?? []
  const batchCount = Math.max(1, Math.ceil(items.length / batchSize))
  const batch = Math.min(batches[active] ?? 0, batchCount - 1)
  const batchItems = items.slice(batch * batchSize, (batch + 1) * batchSize)
  const position = positions[active] ?? 0
  const current =
    batchItems.length > 0 ? batchItems[position % batchItems.length] : null

  const cycle = () => {
    if (batchItems.length < 2) return
    setPositions((previous) => ({
      ...previous,
      [active]: ((previous[active] ?? 0) + 1) % batchItems.length,
    }))
  }

  const nextBatch = () => {
    if (batchCount < 2) return
    setBatches((previous) => ({
      ...previous,
      [active]: (batch + 1) % batchCount,
    }))
    setPositions((previous) => ({ ...previous, [active]: 0 }))
  }

  const copyCurrent = async () => {
    if (!current) return
    const copied = await copyText(lightCopyText(current))
    setCopyState(copied ? 'done' : 'error')
    if (copyTimer.current !== null) {
      window.clearTimeout(copyTimer.current)
    }
    copyTimer.current = window.setTimeout(() => {
      setCopyState('idle')
      copyTimer.current = null
    }, 1800)
  }

  return (
    <section className="panel random-panel" aria-labelledby="random-title">
      <header className="panel-head panel-head-tight">
        <div>
          <h2 id="random-title" className="panel-title panel-title-dark">
            随机盒子
          </h2>
        </div>
        <div className="random-actions">
          <button
            type="button"
            className="pill random-refresh"
            onClick={cycle}
            disabled={loading || batchItems.length < 2}
          >
            <RefreshIcon size={15} />
            换一条
          </button>
          <button
            type="button"
            className="pill random-refresh"
            onClick={nextBatch}
            disabled={loading || batchCount < 2}
            title={`换当天预抓的下一组内容`}
          >
            <RefreshIcon size={15} />
            换一批
          </button>
        </div>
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
        <LightCard
          item={current}
          onCopy={() => void copyCurrent()}
          copyState={copyState}
        />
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

    </section>
  )
}
