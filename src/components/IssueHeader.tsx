import type { Issue } from '../types'
import { dateLabel } from '../lib/dates'

interface IssueHeroProps {
  issue: Issue
  today: string
  isArchive: boolean
}

export function IssueHero({ issue, today, isArchive }: IssueHeroProps) {
  const isToday = issue.date === today

  return (
    <section className="hero" aria-label="日报日期">
      <div className="hero-top">
        <div className="hero-copy">
          <p className="eyebrow">
            {isArchive ? 'ARCHIVE' : isToday ? 'DAILY BRIEF' : 'LATEST ISSUE'}
          </p>
          <h1 className="hero-date">{dateLabel(issue.date)}</h1>
          <p className="hero-sub">
            {issue.weekday}
            {issue.lunar ? <span> · {issue.lunar}</span> : null}
          </p>
        </div>
      </div>

      <div className="hero-meta">
        {isToday ? (
          <span className="status-chip">
            <span className="status-dot" />
            今天的内容已就绪
          </span>
        ) : isArchive ? (
          <span className="status-chip status-chip-muted">往期内容</span>
        ) : (
          <span className="status-chip status-chip-waiting">
            <span className="status-dot" />
            今天的内容还没更新
          </span>
        )}

        {issue.sourceUpdatedLabel ? (
          <span className="hero-updated">60s 更新 {issue.sourceUpdatedLabel}</span>
        ) : null}
      </div>
    </section>
  )
}

interface IssueNoticeProps {
  isArchive: boolean
  issueDate: string
  onBackToLatest: () => void
}

export function IssueNotice({
  isArchive,
  issueDate,
  onBackToLatest,
}: IssueNoticeProps) {
  if (isArchive) {
    return (
      <div className="notice notice-archive">
        <span>正在查看 {dateLabel(issueDate)} 的往期</span>
        <button type="button" className="text-button" onClick={onBackToLatest}>
          回到最新
        </button>
      </div>
    )
  }

  return null
}
