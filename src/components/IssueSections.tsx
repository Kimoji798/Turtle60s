import type { Issue, Story } from '../types'
import { formatHotValue } from '../lib/format'
import { ArrowUpRightIcon, RefreshIcon } from './Icons'

export function DigestCard({ issue }: { issue: Issue }) {
  return (
    <section className="panel digest-panel" aria-labelledby="digest-title">
      <header className="panel-head">
        <div>
          <p className="eyebrow eyebrow-light">01 / 60 SECONDS</p>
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
          <p className="eyebrow">{kicker}</p>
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
}

export function WeiboSection({ items }: WeiboSectionProps) {
  return (
    <section className="panel" aria-labelledby="weibo-title">
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">04 / WEIBO</p>
          <h2 id="weibo-title" className="panel-title panel-title-dark">
            微博热榜
          </h2>
        </div>
        {items.length > 0 ? <span className="panel-count">Top {items.length}</span> : null}
      </header>

      {items.length > 0 ? (
        <div className="hot-list">
          {items.map((item, index) => (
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
      ) : (
        <p className="empty-state">微博热榜暂时没有拿到，晚点刷新看看。</p>
      )}
    </section>
  )
}

interface JokeCardProps {
  text: string
  source: string
  refreshing?: boolean
  error?: string
  onRefresh?: () => void
}

export function JokeCard({
  text,
  source,
  refreshing = false,
  error,
  onRefresh,
}: JokeCardProps) {
  return (
    <section className="panel joke-panel" aria-labelledby="joke-title">
      <header className="panel-head panel-head-tight">
        <div>
          <p className="eyebrow">05 / LAUGH</p>
          <h2 id="joke-title" className="panel-title panel-title-dark">
            每日段子
          </h2>
        </div>
        {onRefresh ? (
          <button
            type="button"
            className="pill joke-refresh"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshIcon
              className={refreshing ? 'is-spinning' : undefined}
              size={14}
            />
            {refreshing ? '正在换…' : '换一条'}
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
      {error ? (
        <p className="joke-error" role="status">
          {error}
        </p>
      ) : null}
    </section>
  )
}
