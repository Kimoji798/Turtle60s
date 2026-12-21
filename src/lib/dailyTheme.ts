export interface DailyTheme {
  card: string
  deep: string
  date: string
  dateDark: string
}

const DAILY_THEMES: DailyTheme[] = [
  { card: '#0f5c6b', deep: '#083a44', date: '#0f5c6b', dateDark: '#7ad7e3' },
  { card: '#1e3f73', deep: '#12294a', date: '#1e3f73', dateDark: '#9ec3ff' },
  { card: '#3a327d', deep: '#211c4d', date: '#3a327d', dateDark: '#b7aeff' },
  { card: '#5c2b63', deep: '#371a3b', date: '#5c2b63', dateDark: '#d7a4dd' },
  { card: '#6c2738', deep: '#401722', date: '#6c2738', dateDark: '#f0a5b5' },
  { card: '#7a3b18', deep: '#4a230e', date: '#7a3b18', dateDark: '#ffc08a' },
  { card: '#245238', deep: '#143221', date: '#245238', dateDark: '#96d3ab' },
  { card: '#334155', deep: '#1e293b', date: '#334155', dateDark: '#b8c6dc' },
  { card: '#1e3a5f', deep: '#12243b', date: '#1e3a5f', dateDark: '#a5c8f0' },
  { card: '#465323', deep: '#283018', date: '#465323', dateDark: '#cbd98d' },
  { card: '#5a2d1e', deep: '#341b12', date: '#5a2d1e', dateDark: '#e7b19b' },
  { card: '#44306d', deep: '#291d42', date: '#44306d', dateDark: '#c7b4f3' },
  { card: '#5f3d14', deep: '#38230b', date: '#5f3d14', dateDark: '#efc07f' },
  { card: '#0e4f5a', deep: '#082e35', date: '#0e4f5a', dateDark: '#8ad7e2' },
]

function dayOfYear(date: string): number {
  const parts = date.split('-').map(Number)
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
    return 0
  }
  const [year, month, day] = parts
  const current = Date.UTC(year, month - 1, day)
  const start = Date.UTC(year, 0, 1)
  return Math.floor((current - start) / 86_400_000)
}

export function dailyThemeFor(date: string): DailyTheme {
  const index = ((dayOfYear(date) % DAILY_THEMES.length) + DAILY_THEMES.length) % DAILY_THEMES.length
  return DAILY_THEMES[index]
}
