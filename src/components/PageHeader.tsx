import type { Issue } from '../types'
import { dateLabel } from '../lib/dates'

interface PageHeaderProps {
  issue: Issue
  title: string
  lead?: string
}

export function PageHeader({ issue, title, lead }: PageHeaderProps) {
  return (
    <header className="page-header">
      <p className="eyebrow">
        {dateLabel(issue.date)} · {issue.weekday}
      </p>
      <h1>{title}</h1>
      {lead ? <p className="page-lead">{lead}</p> : null}
    </header>
  )
}
