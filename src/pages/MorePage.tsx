import { IssueFooter } from '../components/IssueFooter'
import { PageHeader } from '../components/PageHeader'
import { ArchiveIcon, ChevronRightIcon } from '../components/Icons'
import { dateLabel } from '../lib/dates'
import type { ArchiveEntry, Issue } from '../types'

interface MorePageProps {
  issue: Issue
  standalone: boolean
  entries: ArchiveEntry[]
  loadingArchive: boolean
  pendingDate: string | null
  latestDate: string | null
  today: string
  onSelectArchive: (date: string) => void
  onCopy: () => void
  onInstall: () => void
  onOpenArchive: () => void
}

function relativeDayLabel(date: string, today: string): string | null {
  const difference =
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) /
    86_400_000
  if (difference === 0) return '今天'
  if (difference === 1) return '昨天'
  if (difference === 2) return '前天'
  return null
}

export function MorePage({
  issue,
  standalone,
  entries,
  loadingArchive,
  pendingDate,
  latestDate,
  today,
  onSelectArchive,
  onCopy,
  onInstall,
  onOpenArchive,
}: MorePageProps) {
  const recentEntries = entries.slice(0, 3)
  return (
    <>
      <PageHeader
        issue={issue}
        title="更多"
      />
      <main>
        <section className="panel more-panel" aria-labelledby="more-archive-title">
          <header className="panel-head panel-head-tight">
            <div>
              <p className="eyebrow">ARCHIVE / PAST ISSUES</p>
              <h2 id="more-archive-title" className="panel-title panel-title-dark">
                往期早报
              </h2>
            </div>
          </header>
          {recentEntries.length > 0 ? (
            <div
              className="more-archive-list"
              aria-busy={loadingArchive}
              aria-label="最近三期"
            >
              {recentEntries.map((entry) => {
                const isLatest = entry.date === latestDate
                const isPending = entry.date === pendingDate
                return (
                  <button
                    type="button"
                    className={`archive-row more-archive-row ${
                      isLatest ? 'archive-row-latest' : ''
                    }`}
                    key={entry.date}
                    onClick={() => onSelectArchive(entry.date)}
                    disabled={pendingDate !== null}
                  >
                    <span className="archive-date">{dateLabel(entry.date)}</span>
                    <span className="archive-weekday">
                      {relativeDayLabel(entry.date, today) ?? entry.weekday}
                    </span>
                    {isLatest ? <span className="latest-badge">最新</span> : null}
                    <span className="archive-arrow">
                      {isPending ? (
                        <span className="mini-spinner" aria-hidden="true" />
                      ) : (
                        <ChevronRightIcon size={17} />
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="empty-state">还没有往期记录，明天再来看看。</p>
          )}
          <button
            type="button"
            className="secondary-button more-button"
            onClick={onOpenArchive}
          >
            <ArchiveIcon size={17} />
            查看全部往期
          </button>
        </section>

        <IssueFooter
          issue={issue}
          standalone={standalone}
          onCopy={onCopy}
          onInstall={onInstall}
        />
      </main>
    </>
  )
}
