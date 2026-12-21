import { IssueFooter } from '../components/IssueFooter'
import { PageHeader } from '../components/PageHeader'
import { ArchiveIcon } from '../components/Icons'
import type { Issue } from '../types'

interface MorePageProps {
  issue: Issue
  standalone: boolean
  onCopy: () => void
  onInstall: () => void
  onOpenArchive: () => void
}

export function MorePage({
  issue,
  standalone,
  onCopy,
  onInstall,
  onOpenArchive,
}: MorePageProps) {
  return (
    <>
      <PageHeader
        issue={issue}
        title="更多"
        lead="往期、安装和数据来源都在这里。"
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
          <p className="more-copy">
            翻一翻以前的 60 秒、新闻、热榜和段子。
          </p>
          <button
            type="button"
            className="secondary-button more-button"
            onClick={onOpenArchive}
          >
            <ArchiveIcon size={17} />
            打开往期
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
