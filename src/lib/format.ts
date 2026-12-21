import type { Issue } from '../types'
import { dateLabel } from './dates'

export function formatHotValue(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return ''
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(1)}亿`
  if (value >= 10_000) return `${(value / 10_000).toFixed(1)}万`
  return value.toLocaleString('zh-CN')
}

export function issueShareUrl(): string {
  return new URL(import.meta.env.BASE_URL, window.location.origin).href
}

export function buildCopyText(issue: Issue): string {
  const lines: string[] = [
    `Turtle60s · ${dateLabel(issue.date)} ${issue.weekday}`,
  ]

  if (issue.lunar) lines.push(issue.lunar)
  lines.push('')

  if (issue.digest.length > 0) {
    lines.push('【今日60秒】')
    issue.digest.forEach((item, index) => {
      lines.push(`${index + 1}. ${item}`)
    })
    lines.push('')
  }

  if (issue.domestic.length > 0) {
    lines.push('【国内新闻】')
    issue.domestic.forEach((story) => {
      lines.push(`· ${story.title}（${story.source}）`)
    })
    lines.push('')
  }

  if (issue.international.length > 0) {
    lines.push('【国外新闻】')
    issue.international.forEach((story) => {
      lines.push(`· ${story.title}（${story.source}）`)
    })
    lines.push('')
  }

  if (issue.weibo.length > 0) {
    lines.push('【微博热榜】')
    issue.weibo.forEach((item, index) => {
      const heat = formatHotValue(item.hotValue)
      lines.push(`${index + 1}. ${item.title}${heat ? ` · ${heat}` : ''}`)
    })
    lines.push('')
  }

  if (issue.joke?.text) {
    lines.push('【每日段子】')
    lines.push(issue.joke.text)
    lines.push('')
  }

  lines.push(issueShareUrl())
  return lines.join('\n')
}
