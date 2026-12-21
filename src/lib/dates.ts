const SHANGHAI_TIME_ZONE = 'Asia/Shanghai'

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHANGHAI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const hourFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: SHANGHAI_TIME_ZONE,
  hour: '2-digit',
  hour12: false,
})

export function todayInShanghai(now = new Date()): string {
  const parts = dateFormatter.formatToParts(now)
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ''

  return `${value('year')}-${value('month')}-${value('day')}`
}

export function hourInShanghai(now = new Date()): number {
  const parts = hourFormatter.formatToParts(now)
  const raw = parts.find((part) => part.type === 'hour')?.value ?? '0'
  return Number(raw) % 24
}

export function dateLabel(date: string): string {
  const [, month, day] = date.split('-')
  return `${Number(month)}月${Number(day)}日`
}

export function archiveDateLabel(date: string): string {
  const [, month, day] = date.split('-')
  return `${Number(month)}月${Number(day)}日`
}

export function longDateLabel(date: string, weekday: string): string {
  return `${dateLabel(date)} · ${weekday}`
}

const clockFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: SHANGHAI_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function refreshTimeLabel(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const time = clockFormatter.format(date)
  const day = todayInShanghai(date)
  return day === todayInShanghai() ? time : `${day.slice(5)} ${time}`
}
