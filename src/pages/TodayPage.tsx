import { IssueHero } from '../components/IssueHeader'
import { DigestCard } from '../components/IssueSections'
import type { Issue } from '../types'

interface TodayPageProps {
  issue: Issue
  today: string
  isArchive: boolean
}

export function TodayPage({ issue, today, isArchive }: TodayPageProps) {
  return (
    <>
      <IssueHero issue={issue} today={today} isArchive={isArchive} />
      <main>
        <DigestCard issue={issue} />
      </main>
    </>
  )
}
