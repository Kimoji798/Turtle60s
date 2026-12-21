import { IssueHero } from '../components/IssueHeader'
import { DigestCard } from '../components/IssueSections'
import { CopyIcon } from '../components/Icons'
import type { Issue } from '../types'

interface TodayPageProps {
  issue: Issue
  today: string
  isArchive: boolean
  onCopy: () => void
}

export function TodayPage({ issue, today, isArchive, onCopy }: TodayPageProps) {
  return (
    <>
      <IssueHero issue={issue} today={today} isArchive={isArchive} />
      <main>
        <DigestCard issue={issue} />
        <div className="today-actions">
          <button type="button" className="secondary-button" onClick={onCopy}>
            <CopyIcon size={17} />
            复制本期文字
          </button>
        </div>
      </main>
    </>
  )
}
