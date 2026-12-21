import { useEffect, useState, type CSSProperties } from 'react'
import type { Issue, Story } from '../types'
import { dailyThemeFor } from '../lib/dailyTheme'
import { refreshTimeLabel } from '../lib/dates'
import { fetchLiveWeibo } from '../lib/liveNews'
import { formatHotValue } from '../lib/format'
import { useLiveData } from '../lib/useLiveData'
import { ArrowUpRightIcon, RefreshIcon } from './Icons'

export function DigestCard({ issue }: { issue: Issue }) {
  const dailyTheme = dailyThemeFor(issue.date)
  const dailyStyle = {
    '--digest-start': dailyTheme.card,
    '--digest-end': dailyTheme.deep,
  } as CSSProperties

  return (
    <section
      className="panel digest-panel"
      aria-labelledby="digest-title"
      style={dailyStyle}
    >
      <header className="panel-head">
        <div>
          <h2 id="digest-title" className="panel-title">
            今日60秒
          </h2>
        </div>
        {issue.sourceUpdatedLabel ? (
          <span className="digest-updated">
            {issue.sourceUpdatedLabel}
            <small>更新</small>
          </span>
        ) : null}
      </header>

      {issue.digest.length > 0 ? (
        <ol className="digest-list">
          {issue.digest.map((line, index) => (
            <li key={`${index}-${line.slice(0, 12)}`}>
              <span className="digest-number">{String(index + 1).padStart(2, '0')}</span>
              <p>{line}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty-state empty-state-light">这一期的 60 秒内容暂时没有拿到。</p>
      )}

      {issue.tip ? (
        <blockquote className="digest-tip">
          <span className="digest-tip-label">60s 微语</span>
          <p>{issue.tip}</p>
        </blockquote>
      ) : null}

      <footer className="digest-footer">
        <span>来源 · 60s 日报</span>
        {issue.image ? (
          <a href={issue.image} target="_blank" rel="noreferrer noopener">
            看今日原图
            <ArrowUpRightIcon size={14} />
          </a>
        ) : null}
      </footer>
    </section>
  )
}

interface StorySectionProps {
  title: string
  kicker: string
  stories: Story[]
  emptyText: string
}

export function StorySection({ title, kicker, stories, emptyText }: StorySectionProps) {
  const headingId = `story-${kicker.split('/')[0].trim()}`

  return (
    <section className="panel" aria-labelledby={headingId}>
      <header className="panel-head panel-head-tight">
        <div>
          <h2 id={headingId} className="panel-title panel-title-dark">
            {title}
          </h2>
        </div>
        {stories.length > 0 ? <span className="panel-count">{stories.length} 条</span> : null}
      </header>

      {stories.length > 0 ? (
        <div className="story-list">
          {stories.map((story, index) => (
            <a
              key={`${story.url}-${index}`}
              className="story-row"
              href={story.url}
              target="_blank"
              rel="noreferrer noopener"
            >
              <span className="story-index">{String(index + 1).padStart(2, '0')}</span>
              <span className="story-main">
                <span className="story-title">{story.title}</span>
                {story.summary ? (
                  <span className="story-summary">{story.summary}</span>
                ) : null}
                <span className="story-meta">
                  {story.source}
                  {story.timeLabel ? <span> · {story.timeLabel}</span> : null}
                </span>
              </span>
              <ArrowUpRightIcon className="story-arrow" size={15} />
            </a>
          ))}
        </div>
      ) : (
        <p className="empty-state">{emptyText}</p>
      )}
    </section>
  )
}

interface WeiboSectionProps {
  items: Issue['weibo']
  entertainment?: Issue['weibo']
  live?: boolean
  initialRefreshedAt?: string | null
  onLiveCount?: (count: number) => void
}

export function WeiboSection({
  items,
  entertainment,
  live = false,
  initialRefreshedAt,
  onLiveCount,
}: WeiboSectionProps) {
  const [view, setView] = useState<'hot' | 'ent'>('hot')
  const liveState = useLiveData<Issue['weibo']>({
    initial: items,
    initialRefreshedAt,
    cacheKey: live ? 'live:weibo' : '',
    load: fetchLiveWeibo,
    enabled: live && view === 'hot',
  })
  const displayItems = view === 'ent' ? entertainment ?? [] : live ? liveState.data : items

  useEffect(() => {
    if (live) onLiveCount?.(displayItems.length)
  }, [displayItems.length, live, onLiveCount])

  return (
    <section className="panel" aria-labelledby="weibo-title">
      <header className="panel-head panel-head-tight">
        <div>
          <h2 id="weibo-title" className="panel-title panel-title-dark">
            微博
          </h2>
        </div>
        <div className="channel-tools">
          {entertainment && entertainment.length > 0 ? (
            <select
              className="channel-view-select"
              aria-label="微博榜单"
              value={view}
              onChange={(event) => setView(event.target.value as 'hot' | 'ent')}
            >
              <option value="hot">热搜</option>
              <option value="ent">文娱</option>
            </select>
          ) : null}
          {displayItems.length > 0 && !entertainment?.length ? (
            <span className="panel-count">Top {displayItems.length}</span>
          ) : null}
          {live && view === 'hot' ? (
            <button
              type="button"
              className="pill live-refresh"
              onClick={liveState.refresh}
              disabled={liveState.refreshing}
              aria-label="刷新微博热榜"
            >
              <RefreshIcon
                className={liveState.refreshing ? 'is-spinning' : undefined}
                size={14}
              />
              刷新
            </button>
          ) : null}
        </div>
      </header>

      {live && view === 'hot' ? (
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

      {displayItems.length > 0 ? (
        <div className="hot-list">
          {displayItems.map((item, index) => (
            <a
              key={`${item.title}-${index}`}
              className={`hot-row ${index < 3 ? 'hot-row-top' : ''}`}
              href={item.url}
              target="_blank"
              rel="noreferrer noopener"
            >
              <span className="hot-rank">{index + 1}</span>
              <span className="hot-title">{item.title}</span>
              <span className="hot-value">{formatHotValue(item.hotValue)}</span>
            </a>
          ))}
        </div>
      ) : liveState.refreshing ? (
        <p className="empty-state">正在刷新微博热榜…</p>
      ) : (
        <p className="empty-state">微博热榜暂时没有拿到，晚点刷新看看。</p>
      )}

    </section>
  )
}

interface JokeCardProps {
  text: string
  source: string
  onRefresh?: () => void
}

export function JokeCard({ text, source, onRefresh }: JokeCardProps) {
  return (
    <section className="panel joke-panel" aria-labelledby="joke-title">
      <header className="panel-head panel-head-tight">
        <div>
          <h2 id="joke-title" className="panel-title panel-title-dark">
            每日段子
          </h2>
        </div>
        {onRefresh ? (
          <button
            type="button"
            className="pill joke-refresh"
            onClick={onRefresh}
          >
            <RefreshIcon size={14} />
            换一条
          </button>
        ) : null}
      </header>

      <blockquote className="joke-quote" aria-live="polite">
        <span className="joke-mark" aria-hidden="true">
          “
        </span>
        <p>{text}</p>
      </blockquote>
      <p className="joke-source">{source}</p>
    </section>
  )
}
