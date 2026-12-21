import { useEffect, useId, useState } from 'react'
import type { ChannelData } from '../types'
import { ArrowUpRightIcon } from './Icons'

interface ChannelPanelProps {
  channel?: ChannelData
  fallbackLabel: string
  groupLabel: string
  emptyText?: string
}

export function ChannelPanel({
  channel,
  fallbackLabel,
  groupLabel,
  emptyText,
}: ChannelPanelProps) {
  const headingId = useId()
  const [viewKey, setViewKey] = useState<string | null>(null)
  const views = channel?.views ?? []
  const activeView = views.find((view) => view.key === viewKey) ?? views[0]

  useEffect(() => {
    setViewKey(null)
  }, [channel])

  return (
    <section className="panel channel-panel" aria-labelledby={headingId}>
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">{groupLabel} / CHANNEL</p>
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
                {activeView.label} · {activeView.items.length} 条
              </span>
            )}
          </div>
        ) : null}
      </header>

      {channel && activeView && activeView.items.length > 0 ? (
        <div className="channel-list">
          {activeView.items.map((item, index) => {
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
      ) : (
        <p className="empty-state">
          {emptyText ?? `${fallbackLabel}暂时没有拿到，晚点刷新看看。`}
        </p>
      )}
    </section>
  )
}
