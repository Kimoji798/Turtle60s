import { useEffect, useId, useState } from 'react'
import type { ChannelData, ChannelItem } from '../types'
import { refreshTimeLabel } from '../lib/dates'
import { fetchLiveChannel } from '../lib/liveNews'
import type { LiveChannelKey } from '../lib/liveNews'
import { useLiveData } from '../lib/useLiveData'
import { ArrowUpRightIcon, RefreshIcon } from './Icons'

interface ChannelPanelProps {
  channel?: ChannelData
  fallbackLabel: string
  emptyText?: string
  live?: boolean
  liveChannelKey?: LiveChannelKey
  initialRefreshedAt?: string | null
  onLiveCount?: (count: number) => void
}

export function ChannelPanel({
  channel,
  fallbackLabel,
  emptyText,
  live = false,
  liveChannelKey,
  initialRefreshedAt,
  onLiveCount,
}: ChannelPanelProps) {
  const headingId = useId()
  const [viewKey, setViewKey] = useState<string | null>(null)
  const views = channel?.views ?? []
  const activeView = views.find((view) => view.key === viewKey) ?? views[0]
  const liveEnabled = Boolean(
    live &&
      liveChannelKey &&
      activeView &&
      !(liveChannelKey === 'maoyan' && activeView.key === 'global'),
  )
  const liveState = useLiveData<ChannelItem[]>({
    initial: activeView?.items ?? [],
    initialRefreshedAt,
    cacheKey:
      liveEnabled && activeView
        ? `live:${liveChannelKey}:${activeView.key}`
        : '',
    load: () =>
      liveChannelKey && activeView
        ? fetchLiveChannel(liveChannelKey, activeView.key)
        : Promise.resolve([]),
    enabled: liveEnabled,
  })
  const displayItems = live && activeView ? liveState.data : activeView?.items ?? []

  useEffect(() => {
    setViewKey(null)
  }, [channel])

  useEffect(() => {
    if (live) onLiveCount?.(displayItems.length)
  }, [displayItems.length, live, onLiveCount])

  return (
    <section className="panel channel-panel" aria-labelledby={headingId}>
      <header className="panel-head panel-head-tight">
        <div>
          <h2 id={headingId} className="panel-title panel-title-dark">
            {channel?.label ?? fallbackLabel}
          </h2>
        </div>
        {channel && activeView ? (
          <div className="channel-tools">
            {views.length > 1 ? (
              <select
                className="channel-view-select"
                aria-label={`${channel.label}子榜单`}
                value={activeView.key}
                onChange={(event) => setViewKey(event.target.value)}
              >
                {views.map((view) => (
                  <option key={view.key} value={view.key}>
                    {view.label}
                  </option>
                ))}
              </select>
            ) : (
              <span className="panel-count">
                {activeView.label} · {displayItems.length} 条
              </span>
            )}
            {liveEnabled ? (
              <button
                type="button"
                className="pill live-refresh"
                onClick={liveState.refresh}
                disabled={liveState.refreshing}
                aria-label={`刷新${channel.label}`}
              >
                <RefreshIcon
                  className={liveState.refreshing ? 'is-spinning' : undefined}
                  size={14}
                />
                刷新
              </button>
            ) : null}
          </div>
        ) : null}
      </header>

      {liveEnabled && channel && activeView ? (
        <div className="live-refresh-meta" aria-live="polite">
          <span>
            {liveState.refreshing
              ? '正在刷新…'
              : liveState.error
                ? '刷新失败'
                : '实时更新'}
          </span>
          <span>最近刷新 {refreshTimeLabel(liveState.refreshedAt)}</span>
        </div>
      ) : null}

      {channel && activeView && displayItems.length > 0 ? (
        <div className="channel-list">
          {displayItems.map((item, index) => {
            const content = (
              <>
                <span className="channel-rank">{index + 1}</span>
                <span className="channel-main">
                  <span className="channel-title">{item.title}</span>
                  {item.subtitle ? (
                    <span className="channel-subtitle">{item.subtitle}</span>
                  ) : null}
                  {item.meta ? <span className="channel-meta">{item.meta}</span> : null}
                </span>
                {item.url ? (
                  <ArrowUpRightIcon className="channel-arrow" size={15} />
                ) : null}
              </>
            )

            return item.url ? (
              <a
                key={`${item.title}-${index}`}
                className="channel-row"
                href={item.url}
                target="_blank"
                rel="noreferrer noopener"
              >
                {content}
              </a>
            ) : (
              <div
                key={`${item.title}-${index}`}
                className="channel-row channel-row-static"
              >
                {content}
              </div>
            )
          })}
        </div>
      ) : liveState.refreshing ? (
        <p className="empty-state">正在刷新…</p>
      ) : (
        <p className="empty-state">
          {emptyText ?? `${fallbackLabel}暂时没有拿到，晚点刷新看看。`}
        </p>
      )}

    </section>
  )
}
