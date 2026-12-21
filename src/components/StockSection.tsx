import { useId, useMemo } from 'react'
import { refreshTimeLabel } from '../lib/dates'
import type { ChannelData, ChannelItem } from '../types'

function valueTone(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return ''
  return value > 0 ? 'life-value-up' : value < 0 ? 'life-value-down' : ''
}

const MARKET_ORDER = ['A股', '港股', '美股', '日股', '欧股', '亚太']

function formatIndexPrice(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function StockDelta({
  change,
  changePct,
}: {
  change?: number
  changePct?: number
}) {
  if (
    typeof change !== 'number' ||
    !Number.isFinite(change) ||
    typeof changePct !== 'number' ||
    !Number.isFinite(changePct)
  ) {
    return null
  }
  const tone = change > 0 ? 'up' : change < 0 ? 'down' : 'flat'
  return (
    <span className={`life-delta life-delta-${tone}`}>
      <span className="life-delta-symbol" aria-hidden="true">
        {tone === 'up' ? '▲' : tone === 'down' ? '▼' : '—'}
      </span>{' '}
      {change > 0 ? '+' : ''}
      {change.toFixed(2)} ({changePct > 0 ? '+' : ''}
      {changePct.toFixed(2)}%)
    </span>
  )
}

function groupByMarket(items: ChannelItem[]): Array<[string, ChannelItem[]]> {
  const groups = new Map<string, ChannelItem[]>()
  for (const item of items) {
    const market = item.market || '其他'
    const group = groups.get(market)
    if (group) group.push(item)
    else groups.set(market, [item])
  }
  const ordered: Array<[string, ChannelItem[]]> = []
  for (const market of MARKET_ORDER) {
    const group = groups.get(market)
    if (group) {
      ordered.push([market, group])
      groups.delete(market)
    }
  }
  for (const [market, group] of groups) ordered.push([market, group])
  return ordered
}

export function StockSection({
  channel,
  refreshedAt,
}: {
  channel?: ChannelData
  refreshedAt?: string | null
}) {
  const headingId = useId()
  const items = channel?.views[0]?.items ?? []
  const groups = useMemo(() => groupByMarket(items), [items])

  return (
    <section
      className="panel channel-panel stock-panel"
      aria-labelledby={headingId}
    >
      <header className="panel-head panel-head-tight">
        <div>
          <h2 id={headingId} className="panel-title panel-title-dark">
            {channel?.label ?? '股票'}
          </h2>
        </div>
        {items.length > 0 ? (
          <div className="channel-tools">
            <span className="panel-count">{items.length} 个指数</span>
          </div>
        ) : null}
      </header>

      {groups.length > 0 ? (
        <>
          {groups.map(([market, rows]) => (
            <section className="stock-market" key={market}>
              <h3 className="stock-market-title">{market}</h3>
              <div className="metal-list">
                {rows.map((item) => {
                  const content = (
                    <>
                      <span className="metal-name">{item.title}</span>
                      <span className="metal-price">
                        <strong className={valueTone(item.change)}>
                          {formatIndexPrice(item.price)}
                        </strong>
                      </span>
                      <StockDelta
                        change={item.change}
                        changePct={item.changePct}
                      />
                    </>
                  )
                  return item.url ? (
                    <a
                      className="metal-row stock-row"
                      key={item.title}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {content}
                    </a>
                  ) : (
                    <div className="metal-row stock-row" key={item.title}>
                      {content}
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
          <div className="panel-foot">
            <span>东方财富</span>
            {refreshedAt ? (
              <span>更新 {refreshTimeLabel(refreshedAt)}</span>
            ) : null}
          </div>
        </>
      ) : (
        <p className="empty-state">股票指数暂时没有拿到，晚点刷新看看。</p>
      )}
    </section>
  )
}
